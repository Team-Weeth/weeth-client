import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateScheduleModal } from '@/components/admin/schedule/modal/CreateScheduleModal';
import { NO_CARDINAL_MESSAGE } from '@/constants/admin/schedule.constants';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { ScheduleType } from '@/types/admin/schedule';

let mockCardinals: { id: number; cardinalNumber: number }[] | undefined;

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({ toastError: jest.fn(), toastSuccess: jest.fn() }));
jest.mock('@/hooks/queries/useCardinalsQuery', () => ({
  useCardinals: () => ({ data: mockCardinals }),
}));
jest.mock('@/lib/apis/adminSchedule', () => ({
  adminScheduleApi: { createEvent: jest.fn(), createSession: jest.fn() },
}));

function renderModal(activeTab: ScheduleType = 'EVENT', cardinalNumber: number | null = 7) {
  const onOpenChange = jest.fn();
  render(
    <CreateScheduleModal
      open
      onOpenChange={onOpenChange}
      cardinalNumber={cardinalNumber}
      activeTab={activeTab}
    />,
    { wrapper: createWrapper(createQueryClient()) },
  );
  // 모달이 열리면 body에 pointer-events: none이 걸려 바깥 클릭을 재현하려면 검사를 꺼야 함
  return { user: userEvent.setup({ pointerEventsCheck: 0 }), onOpenChange };
}

const titleInput = () => screen.getAllByRole('textbox')[0];
const discardButton = () => screen.findByRole('button', { name: '변경사항 폐기' });

describe('CreateScheduleModal (integration)', () => {
  beforeEach(() => {
    mockCardinals = [{ id: 1, cardinalNumber: 7 }];
  });

  describe('닫기 확인', () => {
    const closeActions: [string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>][] = [
      ['취소', (user) => user.click(screen.getByRole('button', { name: '취소' }))],
      ['X', (user) => user.click(screen.getByRole('button', { name: '닫기' }))],
      ['ESC', (user) => user.keyboard('{Escape}')],
    ];

    it.each(closeActions)('입력한 내용이 없으면 %s로 바로 닫는다', async (_, close) => {
      const { user, onOpenChange } = renderModal();
      await close(user);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it.each(closeActions)('입력한 내용이 있으면 %s에서 확인한 뒤 닫는다', async (_, close) => {
      const { user, onOpenChange } = renderModal();
      await user.type(titleInput(), '중간고사 기간');

      await close(user);
      const discard = await discardButton();
      expect(onOpenChange).not.toHaveBeenCalled();

      await user.click(discard);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('확인창을 ESC로 닫으면 입력값을 유지한다', async () => {
      const { user, onOpenChange } = renderModal();
      await user.type(titleInput(), '중간고사 기간');
      await user.click(screen.getByRole('button', { name: '취소' }));
      await discardButton();

      await user.keyboard('{Escape}');

      await waitFor(() =>
        expect(screen.queryByRole('button', { name: '변경사항 폐기' })).not.toBeInTheDocument(),
      );
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(titleInput()).toHaveValue('중간고사 기간');
    });

    it('바깥 클릭은 입력한 내용이 없을 때만 닫는다', async () => {
      const { user, onOpenChange } = renderModal();
      await user.type(titleInput(), '가');
      await user.click(document.body);
      expect(onOpenChange).not.toHaveBeenCalled();

      await user.clear(titleInput());
      await user.click(document.body);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('세션은 반복 설정만 바꿔도 확인한다', async () => {
      const { user, onOpenChange } = renderModal('SESSION');
      await user.click(screen.getByRole('button', { name: '안 함' }));
      await user.click(await screen.findByRole('menuitem', { name: '매주' }));

      await user.click(screen.getByRole('button', { name: '취소' }));

      expect(await discardButton()).toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('저장에 성공하면 확인 없이 닫는다', async () => {
      (adminScheduleApi.createEvent as jest.Mock).mockResolvedValue({ data: { data: null } });
      const { user, onOpenChange } = renderModal();
      await user.type(titleInput(), '중간고사 기간');
      await user.click(screen.getByRole('button', { name: '저장' }));

      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
      expect(screen.queryByRole('button', { name: '변경사항 폐기' })).not.toBeInTheDocument();
    });
  });

  describe('기수가 없는 동아리', () => {
    it('저장할 수 없는 이유를 표시한다', () => {
      mockCardinals = [];
      renderModal('EVENT', null);
      expect(screen.getByRole('alert')).toHaveTextContent(NO_CARDINAL_MESSAGE);
      expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    });

    it('기수를 아직 불러오지 못했으면 기수가 없다고 안내하지 않는다', () => {
      mockCardinals = undefined;
      renderModal('EVENT', null);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
