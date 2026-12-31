import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MobileScheduleCreatePage } from '@/components/admin/schedule/general/MobileScheduleCreatePage';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { useTourStore } from '@/stores/useTourStore';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import { formatDateDisplay, toDateInputValue } from '@/utils/shared/date';
import type { ScheduleType } from '@/types/admin/schedule';

let mockCardinals = [{ id: 1, cardinalNumber: 7 }];

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({ toastError: jest.fn(), toastSuccess: jest.fn() }));
jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: mockCardinals }),
}));
jest.mock('@/lib/apis/adminSchedule', () => ({
  adminScheduleApi: { createEvent: jest.fn(), createSession: jest.fn() },
}));

const createEvent = adminScheduleApi.createEvent as jest.Mock;
const createSession = adminScheduleApi.createSession as jest.Mock;

function renderPage(type: ScheduleType, cardinalNumber: number | null = 7) {
  const onClose = jest.fn();
  const view = render(
    <MobileScheduleCreatePage type={type} cardinalNumber={cardinalNumber} onClose={onClose} />,
    {
      wrapper: createWrapper(createQueryClient()),
    },
  );
  return { user: userEvent.setup(), onClose, unmount: view.unmount };
}

const titleInput = () => screen.getAllByRole('textbox')[0];
const saveButton = () => screen.getByRole('button', { name: '저장' });
const backButton = () => screen.getByRole('button', { name: '뒤로 가기' });

describe('MobileScheduleCreatePage (integration)', () => {
  beforeEach(() => {
    mockCardinals = [{ id: 1, cardinalNumber: 7 }];
    createEvent.mockReset().mockResolvedValue({ data: { data: null } });
    createSession.mockReset().mockResolvedValue({ data: { data: null } });
  });

  it('일반 일정을 저장하면 현재 기수로 요청하고 닫는다', async () => {
    const { user, onClose } = renderPage('EVENT');
    const today = toDateInputValue();
    expect(saveButton()).toBeDisabled();

    await user.type(titleInput(), '중간고사 기간');
    await user.click(saveButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(createEvent).toHaveBeenCalledWith('club-1', {
      title: '중간고사 기간',
      content: '',
      location: '',
      cardinal: 7,
      start: `${today}T00:00:00`,
      end: `${today}T23:55:00`,
    });
  });

  it.each<ScheduleType>(['EVENT', 'SESSION'])(
    '%s: 기수가 없으면 저장할 수 없는 이유를 표시한다',
    (type) => {
      mockCardinals = [];
      renderPage(type, null);

      expect(screen.getByRole('alert')).toHaveTextContent('등록된 기수가 없어 저장할 수 없습니다.');
      expect(saveButton()).toBeDisabled();
    },
  );

  it('반복 세션을 저장하면 고른 기수와 반복 설정으로 요청하고 닫는다', async () => {
    const { user, onClose } = renderPage('SESSION');

    await user.type(titleInput(), '7기 정기 모임');
    expect(saveButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '7기' }));
    expect(screen.queryByText('반복 종료')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '반복 설정 안 함' }));
    await user.click(await screen.findByRole('menuitem', { name: '매주' }));
    expect(screen.getByText('반복 종료')).toBeInTheDocument();
    await user.click(saveButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(createSession).toHaveBeenCalledWith(
      'club-1',
      expect.objectContaining({
        title: '7기 정기 모임',
        cardinal: 7,
        recurrenceType: 'WEEKLY',
        recurrenceEndDate: toDateInputValue(),
      }),
    );
  });

  it('저장에 실패하면 입력값을 유지하고 다시 저장할 수 있다', async () => {
    let rejectRequest: (error: Error) => void = () => {};
    createEvent.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectRequest = reject;
        }),
    );
    const { user, onClose } = renderPage('EVENT');

    await user.type(titleInput(), '중간고사 기간');
    await user.click(saveButton());
    await waitFor(() => expect(saveButton()).toBeDisabled());
    await act(async () => rejectRequest(new Error('요청 실패')));

    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
    expect(titleInput()).toHaveValue('중간고사 기간');
    await user.click(saveButton());
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it.each<ScheduleType>(['EVENT', 'SESSION'])(
    '%s: 입력한 내용이 없으면 뒤로 가기로 바로 닫는다',
    async (type) => {
      const { user, onClose } = renderPage(type);
      await user.click(backButton());
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  );

  it('입력한 내용이 있으면 폐기를 확인한 뒤에 닫는다', async () => {
    const { user, onClose } = renderPage('EVENT');
    await user.type(titleInput(), '중간고사 기간');

    await user.click(backButton());
    expect(onClose).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: '변경사항 폐기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('세션은 기수만 골라도 폐기를 확인한다', async () => {
    const { user, onClose } = renderPage('SESSION');
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '7기' }));

    await user.click(backButton());
    expect(await screen.findByRole('button', { name: '변경사항 폐기' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each<[ScheduleType, string[]]>([
    ['EVENT', []],
    ['SESSION', ['session-create']],
  ])('%s: 열려 있는 동안 페이지 투어를 보류하고, 닫히면 해제한다', (type, contexts) => {
    const { unmount } = renderPage(type);
    expect(useTourStore.getState().openModals).toHaveLength(1);
    expect(useTourStore.getState().contexts).toEqual(contexts);

    unmount();
    expect(useTourStore.getState().openModals).toHaveLength(0);
    expect(useTourStore.getState().contexts).toEqual([]);
  });

  it('세션 기간이 반복 주기 이상이면 종료 일자 아래에 이유를 표시하고 저장을 막는다', async () => {
    const { user } = renderPage('SESSION');

    await user.type(titleInput(), '7기 정기 모임');
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '7기' }));
    const today = formatDateDisplay(toDateInputValue());
    await user.click(screen.getAllByRole('button', { name: today })[1]);
    await user.click(await screen.findByRole('button', { name: '다음' }));
    await user.click(screen.getByRole('button', { name: '15' }));
    await user.click(screen.getByRole('button', { name: '반복 설정 안 함' }));
    await user.click(await screen.findByRole('menuitem', { name: '매일' }));

    expect(
      screen.getByText('매일 반복하려면 시작부터 종료까지 24시간보다 짧아야 합니다.'),
    ).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '반복 설정 매일' }));
    await user.click(await screen.findByRole('menuitem', { name: '안 함' }));
    expect(saveButton()).toBeEnabled();
  });
});
