import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditSessionModalContent } from '@/components/admin/schedule/modal/EditSessionModalContent';

const mockSubmitUpdate = jest.fn();
const mockSubmitDeleteSession = jest.fn();
const mockSubmitDeleteGroup = jest.fn();

jest.mock('@/hooks/admin/useSessionMutations', () => ({
  useSessionMutations: () => ({
    submitUpdate: mockSubmitUpdate,
    submitDeleteSession: mockSubmitDeleteSession,
    submitDeleteGroup: mockSubmitDeleteGroup,
    forceConfirmDialog: null,
  }),
}));

let mockEnd = '2026-06-10T12:00:00';
jest.mock('@/hooks/queries/admin/useAdminScheduleQueries', () => ({
  useAdminSessionDetail: () => ({
    data: {
      id: 1,
      title: '기존 세션 제목',
      description: '내용',
      location: '장소',
      start: '2026-06-10T10:00:00',
      end: mockEnd,
      type: 'SESSION',
      cardinal: 7,
      creatorName: '',
      recurrenceType: null,
      recurrenceEndDate: null,
    },
  }),
}));

jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({
    data: [
      { id: 1, cardinalNumber: 7 },
      { id: 2, cardinalNumber: 8 },
    ],
  }),
}));

let mockSessionOptionEditEnabled = false;
jest.mock('@/constants/admin/session.constants', () => ({
  ...jest.requireActual('@/constants/admin/session.constants'),
  get SESSION_OPTION_EDIT_ENABLED() {
    return mockSessionOptionEditEnabled;
  },
}));

// ScheduleFormBody를 경량 대체체로 모킹 — 제목 필드와 세션 전용 슬롯(기수·반복 설정)만 노출
jest.mock('@/components/admin/schedule/modal/ScheduleFormBody', () => ({
  ScheduleFormBody: ({
    form,
    onFormChange,
    afterTitle,
    afterDateRange,
  }: {
    form: { title: string };
    onFormChange: (patch: { title: string }) => void;
    afterTitle?: React.ReactNode;
    afterDateRange?: React.ReactNode;
  }) => (
    <>
      <input
        aria-label="세션 제목"
        value={form.title}
        onChange={(e) => onFormChange({ title: e.target.value })}
      />
      {afterTitle}
      {afterDateRange}
    </>
  ),
}));

function createRefs() {
  return {
    hasChangesRef: React.createRef<boolean>() as React.RefObject<boolean>,
    requestCloseRef: React.createRef<(() => void) | null>() as React.RefObject<(() => void) | null>,
  };
}

function renderComponent(props: {
  sessionId?: number;
  isRecurring?: boolean;
  isChildOfRecurringGroup?: boolean;
  groupId?: number | null;
  onClose?: () => void;
}) {
  const { hasChangesRef, requestCloseRef } = createRefs();
  const onClose = props.onClose ?? jest.fn();

  render(
    <EditSessionModalContent
      sessionId={props.sessionId ?? 1}
      isRecurring={props.isRecurring ?? false}
      isChildOfRecurringGroup={props.isChildOfRecurringGroup}
      groupId={props.groupId ?? null}
      recurrenceType={props.isRecurring ? 'WEEKLY' : 'NONE'}
      onClose={onClose}
      hasChangesRef={hasChangesRef}
      requestCloseRef={requestCloseRef}
    />,
  );

  return { onClose };
}

describe('EditSessionModalContent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnd = '2026-06-10T12:00:00';
  });

  it('세션 수정 헤더와 저장/취소 버튼을 렌더링한다', () => {
    renderComponent({});

    expect(screen.getByText('세션 수정')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '취소' })).toBeInTheDocument();
  });

  it('기존 세션 제목이 폼에 표시된다', () => {
    renderComponent({});

    expect(screen.getByDisplayValue('기존 세션 제목')).toBeInTheDocument();
  });

  it('변경 없이 취소 클릭 시 onClose를 즉시 호출한다', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderComponent({ onClose });

    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('변경 없이 닫기 버튼 클릭 시 onClose를 즉시 호출한다', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderComponent({ onClose });

    await user.click(screen.getByRole('button', { name: '닫기' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('비반복 세션 저장 시 단건 업데이트를 호출한다', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderComponent({ isRecurring: false, onClose });

    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(mockSubmitUpdate).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ title: '기존 세션 제목' }),
      'THIS_ONLY',
      false,
      expect.objectContaining({ onSuccess: onClose }),
    );
  });

  it('기수·반복 설정 칸은 서버 지원 전까지 보이지 않는다', () => {
    renderComponent({ isRecurring: false });

    expect(screen.queryByText('기수')).not.toBeInTheDocument();
    expect(screen.queryByText('반복 설정')).not.toBeInTheDocument();
    expect(screen.queryByText('반복 종료')).not.toBeInTheDocument();
  });

  describe('기수·반복 설정 칸 노출 시', () => {
    beforeEach(() => {
      mockSessionOptionEditEnabled = true;
    });
    afterEach(() => {
      mockSessionOptionEditEnabled = false;
    });

    it('기수를 바꿔 저장하면 cardinal을 함께 보낸다', async () => {
      const user = userEvent.setup();
      renderComponent({ isRecurring: false });

      await user.click(screen.getByRole('button', { name: '기수 7기' }));
      await user.click(await screen.findByRole('menuitem', { name: '8기' }));
      await user.click(screen.getByRole('button', { name: '저장' }));

      expect(mockSubmitUpdate).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ cardinal: 8 }),
        'THIS_ONLY',
        false,
        expect.anything(),
      );
    });

    it('단일 세션에 반복을 설정하면 반복 종료 칸을 보여주고 유형과 종료일을 함께 보낸다', async () => {
      const user = userEvent.setup();
      renderComponent({ isRecurring: false });

      await user.click(screen.getByRole('button', { name: '반복 설정 안 함' }));
      await user.click(await screen.findByRole('menuitem', { name: '매주' }));
      expect(screen.getByText('반복 종료')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '저장' }));

      expect(mockSubmitUpdate).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ recurrenceType: 'WEEKLY', recurrenceEndDate: '2026-06-10' }),
        'THIS_ONLY',
        false,
        expect.anything(),
      );
    });
  });

  it('반복 묶음을 저장하면 범위 선택 없이 전체 회차에 저장한다', async () => {
    const user = userEvent.setup();
    renderComponent({ isRecurring: true, isChildOfRecurringGroup: false, groupId: 10 });

    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(screen.queryByText('이 변경사항을 어떻게 저장할까요?')).not.toBeInTheDocument();
    expect(mockSubmitUpdate).toHaveBeenCalledWith(
      1,
      expect.anything(),
      'THIS_AND_FUTURE',
      false,
      expect.anything(),
    );
  });

  it('반복 세션의 회차를 저장하면 범위 선택 다이얼로그를 표시한다', async () => {
    const user = userEvent.setup();
    renderComponent({ isRecurring: true, isChildOfRecurringGroup: true });

    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(screen.getByText('이 변경사항을 어떻게 저장할까요?')).toBeInTheDocument();
  });

  it('삭제 메뉴를 클릭하면 삭제 확인 다이얼로그가 표시된다', async () => {
    const user = userEvent.setup();
    renderComponent({ isRecurring: false });

    await user.click(screen.getByRole('button', { name: '메뉴' }));
    await user.click(screen.getByText('세션 삭제'));

    expect(screen.getByText('해당 세션을 삭제하시겠어요?')).toBeInTheDocument();
  });

  it('비반복 단일 세션 삭제 확인 시 THIS_ONLY로 삭제한다', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderComponent({ isRecurring: false, onClose });

    await user.click(screen.getByRole('button', { name: '메뉴' }));
    await user.click(screen.getByText('세션 삭제'));
    await user.click(screen.getByRole('button', { name: '삭제' }));

    expect(mockSubmitDeleteSession).toHaveBeenCalledWith(
      1,
      'THIS_ONLY',
      false,
      expect.objectContaining({ onSuccess: onClose }),
    );
  });

  it('반복 그룹 세션 삭제 확인 시 그룹 삭제를 호출한다', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();
    renderComponent({ isRecurring: true, isChildOfRecurringGroup: false, groupId: 10, onClose });

    await user.click(screen.getByRole('button', { name: '메뉴' }));
    await user.click(screen.getByText('세션 삭제'));
    await user.click(screen.getByRole('button', { name: '모든 세션 일정 삭제' }));

    expect(mockSubmitDeleteGroup).toHaveBeenCalledWith(
      10,
      false,
      expect.objectContaining({ onSuccess: onClose }),
    );
  });

  it('회차의 기간이 반복 주기 이상이면 이 세션만 저장할 수 있다', async () => {
    const user = userEvent.setup();
    mockEnd = '2026-07-08T12:00:00';
    renderComponent({ isRecurring: true, isChildOfRecurringGroup: true });

    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      '매주 반복하려면 시작부터 종료까지 7일보다 짧아야 합니다.',
    );
    expect(
      screen.queryByRole('button', { name: '이후 모든 세션 일정에 대해 저장' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '이 세션 일정만 저장' }));
    expect(mockSubmitUpdate.mock.calls[0][2]).toBe('THIS_ONLY');
  });
});
