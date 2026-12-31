import { useState } from 'react';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams, useSearchParams } from 'next/navigation';

import { AttendancePageContent } from '@/components/admin/attendance/AttendancePageContent';
import { BoardPageContent } from '@/components/admin/board/BoardPageContent';
import { ClubInfoPageContent } from '@/components/admin/club-info/ClubInfoPageContent';
import { DuesPageContent } from '@/components/admin/dues/DuesPageContent';
import { TransactionFormModal } from '@/components/admin/dues/modal/TransactionFormModal';
import { CardinalPillList } from '@/components/admin/member/CardinalPillList';
import { useMemberPositionEditor } from '@/components/admin/member/hooks/useMemberPositionEditor';
import { AddCardinalModal } from '@/components/admin/member/modal/AddCardinalModal';
import { PenaltyPageContent } from '@/components/admin/penalty/PenaltyPageContent';
import {
  getTransactionDraftForm,
  useDuesTransactionModals,
} from '@/hooks/admin/useDuesTransactionModals';
import { useNavigationGuard } from '@/hooks/useNavigationGuard';
import { getDraftKey, saveDraft } from '@/lib/draft/sessionDraft';
import { server } from '@/mocks/server';
import { useClubStore } from '@/stores/useClubStore';
import { useSelectedCardinalStore } from '@/stores/useSelectedCardinalStore';
import { mockMatchMedia } from '@/test-utils/browser';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { DuesTransaction } from '@/types/admin/dues';

jest.mock('@/lib/auth/sessionExpired', () => ({
  isLeavingForSessionExpired: jest.fn(),
  redirectToSessionExpiredLogin: jest.fn(),
}));
jest.mock('@/hooks/useNavigationGuard', () => ({
  useNavigationGuard: jest.fn(() => ({ open: false, onConfirm: jest.fn(), onCancel: jest.fn() })),
}));

const CLUB_ID = 'club-1';
const ok = (data: unknown) => HttpResponse.json({ code: 200, message: '성공', data });
const createBoard = (id: number, name: string) => ({
  id,
  name,
  description: '설명',
  type: 'GENERAL',
  displayOrder: id,
  isDeleted: false,
  commentEnabled: true,
  isPrivate: false,
  writePermission: 'USER',
  postCount: 0,
});
const member = {
  clubMemberId: 21,
  userId: 11,
  name: '홍길동',
  cardinals: [7],
  department: '학과',
  studentId: '20260001',
  memberStatus: 'ACTIVE',
  memberRole: 'USER',
  penaltyCount: 1,
  warningCount: 0,
};
const cardinals = [{ id: 1, cardinalNumber: 7, status: 'IN_PROGRESS' as const }];

/** 다른 탭에서 기수를 바꾼 뒤 새로 연 화면 재현 */
const selectCardinal = (scope: string, cardinalNumber: number) =>
  useSelectedCardinalStore.setState({ selections: { [`${CLUB_ID}:${scope}`]: cardinalNumber } });

const renderPage = (ui: React.ReactElement) =>
  render(ui, { wrapper: createWrapper(createQueryClient()) });

describe('어드민 입력값 보존', () => {
  beforeEach(() => {
    resetDrafts();
    mockMatchMedia(true);
    useClubStore.setState({ clubId: CLUB_ID });
    useSelectedCardinalStore.getState().reset();
    jest.mocked(useSearchParams).mockReturnValue(new URLSearchParams() as never);
    server.use(
      http.get('*', ({ request }) => {
        const { pathname } = new URL(request.url);
        if (/cardinals$/.test(pathname)) return ok(cardinals);
        if (/boards$/.test(pathname)) {
          return ok({
            boards: [createBoard(1, '자유'), createBoard(2, '정보')],
            activeBoardCount: 2,
            maxBoardCount: 10,
            canCreateBoard: true,
          });
        }
        if (/sessions$/.test(pathname)) {
          return ok({
            thisWeek: [],
            sessions: [
              {
                sessions: [10, 11].map((id) => ({
                  id,
                  cardinal: 7,
                  title: `${id}회차`,
                  start: '2026-06-05T19:00:00',
                  end: '2026-06-05T21:00:00',
                  status: 'CLOSED',
                })),
              },
            ],
          });
        }
        if (/attendances\/\d+$/.test(pathname)) {
          return ok([
            { id: 1, name: '홍길동', department: '학과', studentId: '1', status: 'ATTEND' },
          ]);
        }
        if (/penalt/.test(pathname) && /rule/.test(pathname))
          return ok({ penaltyRule: '기존 규정' });
        if (/penalt/.test(pathname)) {
          return ok({
            ...member,
            penalties: [
              {
                penaltyId: 5,
                cardinal: 7,
                penaltyType: 'PENALTY',
                penaltyDescription: '기존 사유',
                score: 1,
                time: '2026-12-05T10:00:00',
              },
            ],
          });
        }
        if (/members/.test(pathname)) return ok({ content: [member], totalPages: 1 });
        return ok({
          name: '위드',
          schoolName: '대학',
          description: '기존 소개',
          contactPhoneNumber: '01012345678',
          contactEmail: 'a@b.com',
          primaryContact: 'PHONE',
        });
      }),
    );
  });

  it('동아리 정보를 복원하고 저장 바를 다시 보여준다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<ClubInfoPageContent schoolNames={['대학']} />);
    await user.type(await screen.findByDisplayValue('기존 소개'), ' 추가');
    leaveForSessionExpired(unmount);

    renderPage(<ClubInfoPageContent schoolNames={['대학']} />);

    expect(await screen.findByDisplayValue('기존 소개 추가')).toBeInTheDocument();
    expect(screen.getByDisplayValue('위드')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /저장/ })).toBeEnabled();
  });

  it('출석은 수정하던 세션 카드를 펼쳐 바꾼 상태로 복원하고, 취소하면 삭제한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<AttendancePageContent />);
    await user.click(await screen.findByText('11회차'));
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.click(await screen.findByRole('button', { name: '홍길동 결석' }));
    expect(sessionStorage).toHaveLength(1);
    leaveForSessionExpired(unmount);

    renderPage(<AttendancePageContent />);

    expect(await screen.findByRole('button', { name: '취소' })).toBeInTheDocument();
    expect(jest.mocked(useNavigationGuard)).toHaveBeenLastCalledWith({
      enabled: true,
      isDraftPreserved: true,
    });
    await user.click(screen.getByRole('button', { name: '취소' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: '취소하기' }));
    await waitFor(() => expect(sessionStorage).toHaveLength(0));
  });

  it('출석은 다른 탭에서 기수를 바꿨어도 수정하던 기수로 복원한다', async () => {
    selectCardinal('default', 7);
    const user = userEvent.setup();
    const { unmount } = renderPage(<AttendancePageContent />);
    await user.click(await screen.findByText('11회차'));
    await user.click(await screen.findByRole('button', { name: '수정' }));
    await user.click(await screen.findByRole('button', { name: '홍길동 결석' }));
    leaveForSessionExpired(unmount);
    selectCardinal('default', 8);

    renderPage(<AttendancePageContent />);

    expect(await screen.findByRole('button', { name: '취소' })).toBeInTheDocument();
    expect(useSelectedCardinalStore.getState().selections).toEqual({ 'club-1:default': 7 });
  });

  it('게시판 생성 모달을 다시 열고, 닫으면 삭제한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<BoardPageContent />);
    await screen.findByText('정보');
    await user.click(screen.getByRole('button', { name: /게시판 (생성|추가|만들기)/ }));
    await user.type(screen.getByLabelText('게시판 이름'), '새 게시판');
    leaveForSessionExpired(unmount);

    renderPage(<BoardPageContent />);

    expect(await screen.findByLabelText('게시판 이름')).toHaveValue('새 게시판');
    expect(screen.getByRole('dialog')).toHaveTextContent('게시판 생성');
    await user.clear(screen.getByLabelText('게시판 이름'));
    await user.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(sessionStorage).toHaveLength(0));
  });

  it('페널티 추가는 고른 멤버와 사유를 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<PenaltyPageContent />);
    await user.click(await screen.findByRole('button', { name: '홍길동 선택' }));
    await user.type(screen.getByRole('textbox', { name: '사유' }), '무단 결석');
    leaveForSessionExpired(unmount);

    renderPage(<PenaltyPageContent />);

    expect(screen.getByRole('textbox', { name: '사유' })).toHaveValue('무단 결석');
    expect(screen.getByRole('button', { name: '기록 추가' })).toBeEnabled();
  });

  it('게시판 수정 모달을 수정하던 게시판으로 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<BoardPageContent />);
    await screen.findByText('정보');
    await user.click(screen.getAllByRole('button', { name: '수정' }).at(-1)!);
    const originalName = (screen.getByLabelText('게시판 이름') as HTMLInputElement).value;
    await user.type(screen.getByLabelText('게시판 이름'), ' 변경');
    leaveForSessionExpired(unmount);

    renderPage(<BoardPageContent />);

    expect(await screen.findByLabelText('게시판 이름')).toHaveValue(`${originalName} 변경`);
    expect(screen.getByRole('dialog')).not.toHaveTextContent('게시판 생성');
  });

  it('수정하던 게시판을 취소로 닫으면 다시 열어도 원본 값이다', async () => {
    const user = userEvent.setup();
    renderPage(<BoardPageContent />);
    await screen.findByText('정보');
    const openEdit = () => user.click(screen.getAllByRole('button', { name: '수정' }).at(-1)!);
    await openEdit();
    const originalName = (screen.getByLabelText('게시판 이름') as HTMLInputElement).value;
    await user.type(screen.getByLabelText('게시판 이름'), ' 변경');
    await user.click(screen.getByRole('button', { name: '취소' }));
    await user.click(screen.getByRole('button', { name: '변경사항 폐기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(sessionStorage).toHaveLength(0);
    await openEdit();
    expect(screen.getByLabelText('게시판 이름')).toHaveValue(originalName);
  });

  it('페널티 규정 모달을 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<PenaltyPageContent />);
    await user.click(screen.getByRole('button', { name: '페널티 설정' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), '새 규정');
    leaveForSessionExpired(unmount);

    renderPage(<PenaltyPageContent />);

    expect(within(await screen.findByRole('dialog')).getByRole('textbox')).toHaveValue('새 규정');
  });

  it('페널티 상세 모달을 같은 멤버로 다시 열고 수정하던 사유를 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<PenaltyPageContent />);
    await user.click(await screen.findByText('홍길동'));
    await user.click(
      await within(await screen.findByRole('dialog')).findByRole('button', { name: '수정' }),
    );
    await user.type(screen.getByLabelText('페널티 사유'), ' 추가');
    leaveForSessionExpired(unmount);

    renderPage(<PenaltyPageContent />);

    expect(await screen.findByLabelText('페널티 사유')).toHaveValue('기존 사유 추가');
    expect(screen.getByRole('dialog')).toHaveTextContent('홍길동');
  });

  it('수정하던 페널티 기록이 삭제됐으면 다른 기록을 수정할 수 있다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage(<PenaltyPageContent />);
    await user.click(await screen.findByText('홍길동'));
    await user.click(
      await within(await screen.findByRole('dialog')).findByRole('button', { name: '수정' }),
    );
    await user.type(screen.getByLabelText('페널티 사유'), ' 추가');
    leaveForSessionExpired(unmount);
    server.use(
      http.get(/penalt/, ({ request }) =>
        /rule/.test(request.url)
          ? ok({ penaltyRule: '기존 규정' })
          : ok({
              ...member,
              penalties: [
                {
                  penaltyId: 6,
                  cardinal: 7,
                  penaltyType: 'PENALTY',
                  penaltyDescription: '다른 사유',
                  score: 1,
                  time: '2026-12-05T10:00:00',
                },
              ],
            }),
      ),
    );

    renderPage(<PenaltyPageContent />);

    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('다른 사유');
    await user.click(within(dialog).getByRole('button', { name: '수정' }));
    expect(screen.getByLabelText('페널티 사유')).toHaveValue('다른 사유');
  });

  it('포지션 설정은 새 옵션의 id가 겹치지 않게 복원한다', () => {
    const initialOptions = [{ id: '1', name: '개발', color: 'primary' as const }];
    const useEditor = () => useMemberPositionEditor({ initialOptions, onSave: jest.fn() });
    const first = renderHook(useEditor);
    act(() => first.result.current.addOption());
    act(() =>
      first.result.current.updateOption(first.result.current.options[1].id, { name: '기획' }),
    );
    leaveForSessionExpired(first.unmount);

    const { result } = renderHook(useEditor);
    act(() => result.current.addOption());

    const { options } = result.current;
    expect(options.map(({ name }) => name)).toEqual(['개발', '기획', '']);
    expect(options[0].id).toBe('1');
    expect(new Set(options.map(({ id }) => id)).size).toBe(3);
  });

  it('기수 추가는 실패하면 입력값을 남기고, 만료 후에도 다시 열린다', async () => {
    server.use(http.post('*', () => HttpResponse.json({ code: 400 }, { status: 400 })));
    const user = userEvent.setup();
    const list = (
      <CardinalPillList cardinals={[]} selectedCardinal="all" onSelectCardinal={jest.fn()} />
    );
    const { unmount } = renderPage(list);
    await user.click(screen.getAllByRole('button').at(-1)!);
    await user.type(screen.getByRole('textbox', { name: '기수' }), '9');
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    expect(screen.getByRole('textbox', { name: '기수' })).toHaveValue('9');
    leaveForSessionExpired(unmount);

    renderPage(list);

    expect(screen.getByRole('textbox', { name: '기수' })).toHaveValue('9');
  });

  it('기수 저장 중 닫고 다시 연 모달은 앞선 저장이 성공해도 닫히지 않는다', async () => {
    const user = userEvent.setup();
    const onSubmit = jest.fn();
    render(
      <AddCardinalModal onSubmit={onSubmit}>
        <button>추가</button>
      </AddCardinalModal>,
    );
    await user.click(screen.getByRole('button', { name: '추가' }));
    await user.type(screen.getByRole('textbox', { name: '기수' }), '9');
    await user.click(screen.getByRole('button', { name: '저장' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: '추가' }));
    await user.type(screen.getByRole('textbox', { name: '기수' }), '10');

    act(() => onSubmit.mock.calls[0][1]());

    expect(screen.getByRole('textbox', { name: '기수' })).toHaveValue('10');
  });

  it('거래내역 폼은 영수증을 뺀 입력값을 복원한다', async () => {
    const user = userEvent.setup();
    function Modal() {
      const [open, setOpen] = useState(true);
      return (
        <TransactionFormModal
          draftForm={getTransactionDraftForm(null)}
          open={open}
          onOpenChange={setOpen}
          title="거래내역 추가"
        />
      );
    }
    const { unmount } = renderPage(<Modal />);
    await user.type(screen.getByLabelText('금액'), '5000');
    await user.type(screen.getByLabelText('거래처'), '인프런');
    leaveForSessionExpired(unmount);

    renderPage(<Modal />);

    expect(screen.getByLabelText('금액')).toHaveValue('5,000');
    expect(screen.getByLabelText('거래처')).toHaveValue('인프런');
    await user.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(sessionStorage).toHaveLength(0));
  });

  it('다시 연 거래내역 모달은 대시보드 스켈레톤으로 바뀌어도 입력값과 작성하던 기수를 유지한다', async () => {
    jest.mocked(useParams).mockReturnValue({ clubId: CLUB_ID });
    server.use(
      http.get('*/dashboard', () =>
        ok({
          accountId: 1,
          summary: { totalAmount: 0, currentBalance: 0 },
          paymentSummary: { paidCount: 0, totalTargetCount: 0 },
          memberVisible: true,
          bankAccountPublic: false,
          bankAccount: null,
          lastModified: null,
          period: { startYearMonth: '2026-09', endYearMonth: '2027-02' },
          monthlyBalances: [],
        }),
      ),
      http.get('*/transactions', () =>
        ok({
          counts: { all: 0, expense: 0, income: 0, dues: 0 },
          transactions: { content: [], totalPages: 1 },
        }),
      ),
    );
    selectCardinal('dues', 7);
    const user = userEvent.setup();
    const { unmount } = renderPage(<DuesPageContent />);
    // 스켈레톤이 지나가기 전의 버튼은 곧 사라지므로 대시보드 응답 이후에 클릭
    await screen.findByText(/2026\.09\./);
    await user.click(screen.getByRole('button', { name: '내역 추가' }));
    await user.type(screen.getByLabelText('거래처'), '인프런');
    leaveForSessionExpired(unmount);
    selectCardinal('dues', 8);

    renderPage(<DuesPageContent />);

    // 모달이 열리면 배경은 접근성 트리에서 빠지므로 텍스트로 대시보드 로딩 완료 확인
    expect(await screen.findByText(/2026\.09\./)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('거래처')).toHaveValue('인프런'));
    expect(sessionStorage.length).toBeGreaterThan(0);
    expect(useSelectedCardinalStore.getState().selections).toEqual({ 'club-1:dues': 7 });
  });

  it('수정 중이던 거래를 같은 거래로 다시 연다', () => {
    const transaction = { id: 4, direction: 'EXPENSE', amount: 100 } as DuesTransaction;
    const onCardinalRestore = jest.fn();
    const useModals = (cardinalNumber = 7) =>
      useDuesTransactionModals({
        clubId: CLUB_ID,
        accountId: 1,
        cardinalNumber,
        onCardinalRestore,
      });
    const wrapper = createWrapper(createQueryClient());
    const first = renderHook(() => useModals(), { wrapper });
    act(() => first.result.current.openDetailModal(transaction));
    act(() => first.result.current.openEditModal());
    saveDraft(getDraftKey(`form:${getTransactionDraftForm(4)}`), { amount: '200' });
    leaveForSessionExpired(first.unmount);

    const { result } = renderHook(() => useModals(8), { wrapper });

    expect(onCardinalRestore).toHaveBeenCalledWith(7);
    expect(result.current.editOpen).toBe(true);
    expect(result.current.addOpen).toBe(false);
    expect(result.current.selectedTransactionId).toBe(4);
    expect(result.current.editingValues).toMatchObject({ amount: '100' });
  });
});
