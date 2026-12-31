import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { AdminScheduleDetailModal } from '@/components/admin/schedule/modal/AdminScheduleDetailModal';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { toastError } from '@/stores/useToastStore';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';

jest.mock('@/stores', () => ({
  useClubId: () => 'club-1',
  useUserRole: () => 'ADMIN',
}));
jest.mock('@/stores/useToastStore', () => ({
  toastError: jest.fn(),
  toastSuccess: jest.fn(),
  toastWarning: jest.fn(),
}));
jest.mock('@/hooks/useIsMobile', () => ({ useIsMobile: () => false }));
jest.mock('@/hooks/useIsTablet', () => ({ useIsTablet: () => true }));

const SCHEDULE: Schedule = {
  id: 3,
  title: '정기 회의',
  type: 'EVENT',
  start: '2026-06-01T10:00:00',
  end: '2026-06-01T12:00:00',
  location: '회의실 A',
  cardinal: 7,
};

function createClubMember(clubMemberId: number, name: string, department: string) {
  return {
    userId: clubMemberId,
    clubMemberId,
    name,
    email: `member${clubMemberId}@weeth.kr`,
    department,
    cardinals: [7],
    memberStatus: 'ACTIVE',
    memberRole: 'USER',
    attendanceCount: 0,
    absenceCount: 0,
    attendanceRate: 0,
    penaltyCount: 0,
  };
}

function mockMembers(members: ReturnType<typeof createClubMember>[]) {
  server.use(
    http.get('/api/proxy/admin/clubs/:clubId/members/:clubMemberId', ({ params }) => {
      const member = members.find(
        ({ clubMemberId }) => clubMemberId === Number(params.clubMemberId),
      );
      return member
        ? HttpResponse.json({ code: 200, message: '성공', data: member })
        : HttpResponse.json({ code: 404, message: '멤버 없음' }, { status: 404 });
    }),
  );
}

function mockScheduleDetail(creatorClubMemberId: number | null, attendeeIds: (number | null)[]) {
  server.use(
    http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', ({ params }) =>
      HttpResponse.json({
        code: 200,
        message: '성공',
        data: {
          id: Number(params.id),
          type: 'EVENT',
          title: '정기 회의',
          start: SCHEDULE.start,
          end: SCHEDULE.end,
          creatorName: '홍길동',
          creatorClubMemberId,
          creatorProfileImageUrl: null,
          totalAttendees: attendeeIds.length,
          attendees: attendeeIds.map((clubMemberId) => ({
            clubMemberId,
            name: '김철수',
            department: '컴퓨터공학과',
            profileImageUrl: null,
            role: 'USER',
          })),
        },
      }),
    ),
  );
}

async function renderModal() {
  const onOpenChange = jest.fn();
  render(
    <TooltipProvider>
      <AdminScheduleDetailModal
        open
        onOpenChange={onOpenChange}
        schedule={SCHEDULE}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />
    </TooltipProvider>,
    { wrapper: createWrapper(createQueryClient()) },
  );
  await screen.findByText('홍길동');
  return { onOpenChange, user: userEvent.setup() };
}

beforeEach(() => {
  jest.clearAllMocks();
  server.use(
    http.get('/api/proxy/admin/clubs/:clubId/positions', () =>
      HttpResponse.json({ code: 200, message: '성공', data: [] }),
    ),
    http.get('/api/proxy/clubs/:clubId/cardinals', () =>
      HttpResponse.json({ code: 200, message: '성공', data: [] }),
    ),
  );
  mockScheduleDetail(1, [2]);
});

describe('AdminScheduleDetailModal — 멤버 상세', () => {
  it('주최자를 누르면 멤버 상세가 열리고, 닫으면 일정 상세로 돌아온다', async () => {
    mockMembers([createClubMember(1, '홍길동', '경영학과')]);
    const { user, onOpenChange } = await renderModal();

    await user.click(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' }));

    expect(await screen.findByRole('heading', { name: '멤버 상세' })).toBeInTheDocument();
    expect(screen.getByText('member1@weeth.kr')).toBeInTheDocument();
    for (const name of ['운영진으로 변경', '포지션 변경', '유저 추방', '기수 변경']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: '확인' }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: '멤버 상세' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' })).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each([
    [0, 'member2@weeth.kr'],
    [1, 'member3@weeth.kr'],
  ])(
    '이름·학과가 같은 참석자가 여러 명이어도 누른 사람의 상세를 연다 (%i번째)',
    async (index, email) => {
      mockScheduleDetail(1, [2, 3]);
      mockMembers([
        createClubMember(2, '김철수', '컴퓨터공학과'),
        createClubMember(3, '김철수', '컴퓨터공학과'),
      ]);
      const { user } = await renderModal();

      await user.click(screen.getByRole('button', { name: '참석자 2명 목록 보기' }));
      await user.click(screen.getAllByRole('button', { name: '김철수 멤버 상세 보기' })[index]);

      expect(await screen.findByText(email)).toBeInTheDocument();
    },
  );

  it('멤버 id가 없으면 주최자·참석자를 누를 수 없다', async () => {
    mockScheduleDetail(null, [null]);
    const { user } = await renderModal();

    expect(screen.queryByRole('button', { name: '홍길동 멤버 상세 보기' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '참석자 1명 목록 보기' }));

    expect(screen.getByText('김철수')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '김철수 멤버 상세 보기' })).not.toBeInTheDocument();
  });

  it('멤버 조회에 실패하면 멤버 상세 대신 안내를 띄운다', async () => {
    mockMembers([]);
    const { user } = await renderModal();

    await user.click(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('멤버 정보를 불러오지 못했습니다.'),
    );
    expect(screen.queryByRole('heading', { name: '멤버 상세' })).not.toBeInTheDocument();
  });

  it('멤버 상세에서 권한을 바꾸면 열린 상세에 바뀐 정보를 보여준다', async () => {
    const member = createClubMember(1, '홍길동', '경영학과');
    mockMembers([member]);
    server.use(
      http.patch('/api/proxy/admin/clubs/:clubId/members/:clubMemberId/role', () => {
        member.memberRole = 'ADMIN';
        return HttpResponse.json({ code: 200, message: '성공', data: null });
      }),
    );
    const { user } = await renderModal();
    await user.click(screen.getByRole('button', { name: '홍길동 멤버 상세 보기' }));

    await user.click(await screen.findByRole('button', { name: '운영진으로 변경' }));
    const confirm = await screen.findByText(/역할을 운영진으로/);
    await user.click(
      within(confirm.closest<HTMLElement>('[role="alertdialog"], [role="dialog"]')!).getByRole(
        'button',
        { name: /변경|확인/ },
      ),
    );

    expect(await screen.findByRole('button', { name: '사용자로 변경' })).toBeInTheDocument();
  });
});

describe('AdminScheduleDetailModal — 상세 조회 중', () => {
  it('목록 데이터와 수정·삭제 버튼은 유지하고, 나머지는 스켈레톤을 표시했다가 채운다', async () => {
    let respond = () => {};
    const gate = new Promise<void>((resolve) => {
      respond = resolve;
    });
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', async () => {
        await gate;
        return HttpResponse.json({
          code: 200,
          message: '성공',
          data: {
            id: SCHEDULE.id,
            type: 'EVENT',
            title: '정기 회의',
            start: SCHEDULE.start,
            end: SCHEDULE.end,
            creatorName: '홍길동',
            totalAttendees: 0,
            attendees: [],
          },
        });
      }),
    );
    render(
      <TooltipProvider>
        <AdminScheduleDetailModal
          open
          onOpenChange={jest.fn()}
          schedule={SCHEDULE}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      </TooltipProvider>,
      { wrapper: createWrapper(createQueryClient()) },
    );

    expect(screen.getByRole('status', { name: '상세 정보를 불러오는 중' })).toBeInTheDocument();
    expect(screen.getAllByText('회의실 A').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /수정/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /삭제/ })).toBeInTheDocument();

    respond();

    expect(await screen.findByText('홍길동')).toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: '상세 정보를 불러오는 중' }),
    ).not.toBeInTheDocument();
  });
});

describe('AdminScheduleDetailModal — 상세 조회 실패', () => {
  it('조회 실패 시 목록 데이터와 함께 실패 안내를 보여주고, 다시 시도로 상세를 불러온다', async () => {
    let failing = true;
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', ({ params }) =>
        failing
          ? HttpResponse.json({ code: 500, message: '서버 오류' }, { status: 500 })
          : HttpResponse.json({
              code: 200,
              message: '성공',
              data: {
                id: Number(params.id),
                type: 'EVENT',
                title: '정기 회의',
                start: SCHEDULE.start,
                end: SCHEDULE.end,
                creatorName: '홍길동',
                totalAttendees: 0,
                attendees: [],
              },
            }),
      ),
    );
    render(
      <TooltipProvider>
        <AdminScheduleDetailModal
          open
          onOpenChange={jest.fn()}
          schedule={SCHEDULE}
          onEdit={jest.fn()}
          onDelete={jest.fn()}
        />
      </TooltipProvider>,
      { wrapper: createWrapper(createQueryClient()) },
    );
    const user = userEvent.setup();

    expect(await screen.findByRole('alert')).toHaveTextContent('상세 정보를 불러오지 못했습니다.');
    expect(screen.getByRole('alertdialog', { name: '정기 회의' })).toBeInTheDocument();

    failing = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('홍길동')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
