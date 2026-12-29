import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateSessionScheduleForm } from '@/components/admin/schedule/modal/CreateSessionScheduleForm';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { toastError } from '@/stores/useToastStore';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({ toastError: jest.fn(), toastSuccess: jest.fn() }));
jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: [{ id: 1, cardinalNumber: 7 }] }),
}));
jest.mock('@/lib/apis/adminSchedule', () => ({
  adminScheduleApi: { createSession: jest.fn() },
}));

const createSession = adminScheduleApi.createSession as jest.Mock;

function renderForm() {
  const onClose = jest.fn();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CreateSessionScheduleForm
        onClose={onClose}
        hasChangesRef={{ current: false }}
        requestCloseRef={{ current: null }}
      />
    </QueryClientProvider>,
  );
  return onClose;
}

describe('CreateSessionScheduleForm 저장 실패', () => {
  it('실패하면 입력값을 유지하고, 다시 저장해 성공하면 닫는다', async () => {
    const user = userEvent.setup();
    let rejectRequest: (error: Error) => void = () => {};
    createSession
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectRequest = reject;
          }),
      )
      .mockResolvedValueOnce({ data: { data: null } });
    const onClose = renderForm();

    const title = screen.getAllByRole('textbox')[0];
    await user.type(title, '정기 모임');
    await user.click(screen.getByRole('button', { name: '기수 선택' }));
    await user.click(await screen.findByRole('menuitem', { name: '7기' }));

    const saveButton = screen.getByRole('button', { name: '저장' });
    await user.click(saveButton);
    await waitFor(() => expect(saveButton).toBeDisabled());
    await user.click(saveButton);
    expect(createSession).toHaveBeenCalledTimes(1);

    await act(async () => rejectRequest(new Error('요청 실패')));
    await waitFor(() => expect(saveButton).toBeEnabled());
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(title).toHaveValue('정기 모임');

    await user.click(saveButton);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(createSession).toHaveBeenCalledTimes(2);
  });
});
