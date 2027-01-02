import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MobileSessionEditPage,
  type MobileSessionEditPageProps,
} from '@/components/admin/schedule/general/MobileSessionEditPage';
import { useEditSessionForm } from '@/hooks/admin/useEditSessionForm';
import { createQueryClient, createWrapper } from '@/test-utils/query';

// 저장·삭제 로직은 PC 모달과 같은 훅이 맡는다(EditSessionModalContent.test.tsx).
// 여기서는 페이지가 훅의 값을 올바르게 보여주고, 조작을 훅으로 넘기는지만 본다.
jest.mock('@/hooks/admin/useEditSessionForm', () => ({ useEditSessionForm: jest.fn() }));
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

const mockUseEditSessionForm = jest.mocked(useEditSessionForm);

function createHookState(overrides: Partial<ReturnType<typeof useEditSessionForm>> = {}) {
  return {
    detail: { cardinal: 7, recurrenceType: 'WEEKLY' },
    sessionOptions: { cardinal: 7, recurrenceType: 'WEEKLY', recurrenceEndDate: '2026-09-30' },
    updateSessionOptions: jest.fn(),
    isRecurrenceEndValid: true,
    form: {
      title: '7기 정기 모임',
      startDate: '2026-07-18',
      startTime: '00:00',
      endDate: '2026-07-23',
      endTime: '23:59',
      location: '가천관 123호',
      content: '',
    },
    updateForm: jest.fn(),
    hasChanges: false,
    isValid: true,
    isPending: false,
    submit: jest.fn(),
    saveConfirmOpen: false,
    setSaveConfirmOpen: jest.fn(),
    confirmSave: jest.fn(),
    deleteConfirmOpen: false,
    setDeleteConfirmOpen: jest.fn(),
    deleteDialogProps: {
      title: '해당 세션을 삭제하시겠어요?',
      actionLabel: '삭제',
      onAction: jest.fn(),
    },
    discardSource: null,
    tryClose: jest.fn(),
    confirmDiscard: jest.fn(),
    closeDiscardAlert: jest.fn(() => jest.fn()),
    forceConfirmDialog: null,
    ...overrides,
  } as unknown as ReturnType<typeof useEditSessionForm>;
}

function renderPage(
  hookOverrides: Partial<ReturnType<typeof useEditSessionForm>> = {},
  props: Partial<MobileSessionEditPageProps> = {},
) {
  const state = createHookState(hookOverrides);
  mockUseEditSessionForm.mockReturnValue(state);
  render(
    <MobileSessionEditPage
      sessionId={10}
      isRecurring
      isChildOfRecurringGroup={false}
      groupId={1}
      recurrenceType="WEEKLY"
      canChangeRecurrenceType
      onClose={jest.fn()}
      {...props}
    />,
    { wrapper: createWrapper(createQueryClient()) },
  );
  return state;
}

describe('MobileSessionEditPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('제목과 폼 값을 보여준다', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: '세션 수정' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('7기 정기 모임')).toBeInTheDocument();
    expect(screen.getByDisplayValue('가천관 123호')).toBeInTheDocument();
  });

  it('기수·반복 설정 칸은 서버 지원 전까지 보이지 않는다', () => {
    renderPage();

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

    it('기수를 고르면 훅의 기수 값을 바꾼다', async () => {
      const user = userEvent.setup();
      const state = renderPage();

      await user.click(screen.getByRole('button', { name: '기수 7기' }));
      await user.click(await screen.findByRole('menuitem', { name: '8기' }));

      expect(state.updateSessionOptions).toHaveBeenCalledWith({ cardinal: 8 });
    });

    it('반복 설정을 고르면 훅의 반복 주기를 바꾼다', async () => {
      const user = userEvent.setup();
      const state = renderPage();

      await user.click(screen.getByRole('button', { name: '반복 설정 매주' }));
      await user.click(await screen.findByRole('menuitem', { name: '매월' }));

      expect(state.updateSessionOptions).toHaveBeenCalledWith({ recurrenceType: 'MONTHLY' });
    });

    it('이전 회차가 있으면 현재 주기 외의 반복 설정은 고를 수 없다', async () => {
      const user = userEvent.setup();
      renderPage({}, { canChangeRecurrenceType: false });

      await user.click(screen.getByRole('button', { name: '반복 설정 매주' }));

      expect(await screen.findByRole('menuitem', { name: '매월' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('menuitem', { name: '매주' })).not.toHaveAttribute('aria-disabled');
    });

    it('반복 중이면 반복 종료 칸을 보여준다', () => {
      renderPage();
      expect(screen.getByText('반복 종료')).toBeInTheDocument();
    });

    it('반복 안 함이면 반복 종료 칸이 없다', () => {
      renderPage({
        sessionOptions: { cardinal: 7, recurrenceType: 'NONE', recurrenceEndDate: '2026-07-23' },
      });
      expect(screen.queryByText('반복 종료')).not.toBeInTheDocument();
    });
  });

  it('훅에 세션 수정 대상 정보를 넘긴다', () => {
    renderPage({}, { sessionId: 11, isChildOfRecurringGroup: true });

    expect(mockUseEditSessionForm).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 11,
        isRecurring: true,
        isChildOfRecurringGroup: true,
        groupId: 1,
      }),
    );
  });

  it('뒤로 가기는 변경사항 확인 흐름(닫기)으로 넘긴다', async () => {
    const user = userEvent.setup();
    const state = renderPage();

    await user.click(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(state.tryClose).toHaveBeenCalledWith('close');
  });

  it('저장 버튼은 훅의 저장을 부른다', async () => {
    const user = userEvent.setup();
    const state = renderPage();

    await user.click(screen.getByRole('button', { name: '저장' }));
    expect(state.submit).toHaveBeenCalled();
  });

  it.each([
    ['입력이 올바르지 않으면', { isValid: false }],
    ['저장 중이면', { isPending: true }],
  ])('%s 저장할 수 없다', (_, overrides) => {
    renderPage(overrides);

    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  });

  it('더보기의 삭제하기는 삭제 확인을 연다', async () => {
    const user = userEvent.setup();
    const state = renderPage();

    await user.click(screen.getByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '삭제하기' }));

    expect(state.setDeleteConfirmOpen).toHaveBeenCalledWith(true);
  });

  it('이후 모두에 저장할 수 없으면 저장 범위 선택에 이유를 보여주고 해당 선택지를 뺀다', () => {
    renderPage({ saveConfirmOpen: true, saveAllError: '7일보다 짧아야 합니다.' });

    expect(screen.getByRole('alertdialog')).toHaveTextContent('7일보다 짧아야 합니다.');
    expect(screen.getByRole('button', { name: '이 세션 일정만 저장' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '이후 모든 세션 일정에 대해 저장' }),
    ).not.toBeInTheDocument();
  });
});
