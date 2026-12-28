import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MobileScheduleEditPage } from '@/components/admin/schedule/general/MobileScheduleEditPage';
import { useEditScheduleForm } from '@/hooks/admin/useEditScheduleForm';
import { useTourStore } from '@/stores/useTourStore';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';

// 저장·삭제 로직은 PC 모달과 같은 훅이 맡는다. 여기서는 페이지가 훅의 값을 보여주고 조작을 넘기는지만 본다.
jest.mock('@/hooks/admin/useEditScheduleForm', () => ({ useEditScheduleForm: jest.fn() }));

const mockUseEditScheduleForm = jest.mocked(useEditScheduleForm);

const SCHEDULE: Schedule = {
  id: 1,
  title: '중간고사 기간',
  type: 'EVENT',
  start: '2026-07-18T00:00:00',
  end: '2026-07-23T23:59:00',
  location: '가천관 123호',
  cardinal: 7,
};

function createHookState(overrides: Partial<ReturnType<typeof useEditScheduleForm>> = {}) {
  return {
    detail: SCHEDULE,
    form: {
      title: '중간고사 기간',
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
    deleteConfirmOpen: false,
    setDeleteConfirmOpen: jest.fn(),
    confirmDelete: jest.fn(),
    discardSource: null,
    tryClose: jest.fn(),
    confirmDiscard: jest.fn(),
    closeDiscardAlert: jest.fn(() => jest.fn()),
    ...overrides,
  } as unknown as ReturnType<typeof useEditScheduleForm>;
}

function renderPage(hookOverrides: Partial<ReturnType<typeof useEditScheduleForm>> = {}) {
  const state = createHookState(hookOverrides);
  mockUseEditScheduleForm.mockReturnValue(state);
  const onClose = jest.fn();
  const onDelete = jest.fn();
  render(<MobileScheduleEditPage schedule={SCHEDULE} onClose={onClose} onDelete={onDelete} />, {
    wrapper: createWrapper(createQueryClient()),
  });
  return { state, onClose, onDelete };
}

describe('MobileScheduleEditPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('제목과 폼 값을 보여준다', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: '일반 일정 수정' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('중간고사 기간')).toBeInTheDocument();
    expect(screen.getByDisplayValue('가천관 123호')).toBeInTheDocument();
    expect(screen.getByText('7기')).toBeInTheDocument();
  });

  it('열려 있는 동안 페이지 투어를 보류한다', () => {
    renderPage();
    expect(useTourStore.getState().openModals).toHaveLength(1);
  });

  it('훅에 수정할 일정과 닫기·삭제 콜백을 넘긴다', () => {
    const { onClose, onDelete } = renderPage();

    expect(mockUseEditScheduleForm).toHaveBeenCalledWith({ scheduleId: 1, onClose, onDelete });
  });

  it('뒤로 가기는 변경사항 확인 흐름(닫기)으로 넘긴다', async () => {
    const user = userEvent.setup();
    const { state } = renderPage();

    await user.click(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(state.tryClose).toHaveBeenCalledWith('close');
  });

  it('저장 버튼은 훅의 저장을 부른다', async () => {
    const user = userEvent.setup();
    const { state } = renderPage();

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
    const { state } = renderPage();

    await user.click(screen.getByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('menuitem', { name: '삭제하기' }));

    expect(state.setDeleteConfirmOpen).toHaveBeenCalledWith(true);
  });

  it('삭제 확인에서 삭제를 누르면 훅의 삭제를 부른다', async () => {
    const user = userEvent.setup();
    const { state } = renderPage({ deleteConfirmOpen: true });

    await user.click(await screen.findByRole('button', { name: '삭제' }));

    expect(state.confirmDelete).toHaveBeenCalled();
  });
});
