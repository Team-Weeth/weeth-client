import { onlineManager } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateScheduleModal } from '@/components/admin/schedule/modal/CreateScheduleModal';
import { NO_CARDINAL_MESSAGE } from '@/constants/admin/schedule.constants';
import { adminScheduleApi } from '@/lib/apis/adminSchedule';
import { toastError } from '@/stores/useToastStore';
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
      await user.click(screen.getByRole('button', { name: '반복 설정 안 함' }));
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

  describe('일반 일정의 기수', () => {
    beforeEach(() => {
      mockCardinals = [
        { id: 1, cardinalNumber: 7 },
        { id: 2, cardinalNumber: 8 },
      ];
      (adminScheduleApi.createEvent as jest.Mock)
        .mockReset()
        .mockResolvedValue({ data: { data: null } });
    });

    it("'전체'에서 열면 기수를 골라야 저장할 수 있다", async () => {
      const { user } = renderModal('EVENT', null);
      await user.type(titleInput(), '중간고사 기간');
      const save = screen.getByRole('button', { name: '저장' });
      expect(save).toBeDisabled();

      await user.click(screen.getByRole('button', { name: '기수 선택' }));
      await user.click(await screen.findByRole('menuitem', { name: '7기' }));
      await user.click(save);

      await waitFor(() =>
        expect(adminScheduleApi.createEvent).toHaveBeenCalledWith(
          'club-1',
          expect.objectContaining({ cardinal: 7 }),
        ),
      );
    });

    it('보고 있던 기수를 미리 선택하고, 바꾸면 닫기 전에 확인한다', async () => {
      const { user, onOpenChange } = renderModal('EVENT', 7);
      await user.click(screen.getByRole('button', { name: '기수 7기' }));
      await user.click(await screen.findByRole('menuitem', { name: '8기' }));
      expect(screen.getByRole('button', { name: '기수 8기' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '취소' }));
      expect(await discardButton()).toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });
  });

  describe('자정을 넘긴 뒤 다시 열기', () => {
    beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 22, 23, 59) }));
    afterEach(() => jest.useRealTimers());

    it.each<ScheduleType>(['EVENT', 'SESSION'])('%s: 기본 날짜가 새 오늘이다', (activeTab) => {
      const modal = (open: boolean) => (
        <CreateScheduleModal
          open={open}
          onOpenChange={jest.fn()}
          cardinalNumber={7}
          activeTab={activeTab}
        />
      );
      const { rerender } = render(modal(true), { wrapper: createWrapper(createQueryClient()) });
      expect(screen.getAllByText(/2026\D+12\D+22/)).toHaveLength(2);

      rerender(modal(false));
      jest.setSystemTime(new Date(2026, 11, 23, 0, 1));
      rerender(modal(true));

      expect(screen.getAllByText(/2026\D+12\D+23/)).toHaveLength(2);
      expect(screen.queryByText(/2026\D+12\D+22/)).not.toBeInTheDocument();
    });
  });

  describe('오프라인에서 저장', () => {
    afterEach(() => onlineManager.setOnline(true));

    it.each([
      ['EVENT', 'createEvent'],
      ['SESSION', 'createSession'],
    ] as const)(
      '%s: 다시 연결돼도 입력값을 유지하고, 다시 저장하면 한 번만 생성한다',
      async (activeTab, method) => {
        const request = adminScheduleApi[method] as jest.Mock;
        request
          .mockReset()
          .mockImplementation(() =>
            onlineManager.isOnline()
              ? Promise.resolve({ data: { data: null } })
              : Promise.reject(new Error('Network Error')),
          );
        (toastError as jest.Mock).mockClear();
        const { user, onOpenChange } = renderModal(activeTab, null);
        await user.type(titleInput(), '정기 모임');
        await user.click(screen.getByRole('button', { name: '기수 선택' }));
        await user.click(await screen.findByRole('menuitem', { name: '7기' }));
        const save = screen.getByRole('button', { name: '저장' });

        onlineManager.setOnline(false);
        await user.click(save);
        await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
        await act(async () => onlineManager.setOnline(true));

        expect(onOpenChange).not.toHaveBeenCalled();
        expect(titleInput()).toHaveValue('정기 모임');
        expect(request).toHaveBeenCalledTimes(1);

        await user.click(save);
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(request).toHaveBeenCalledTimes(2);
      },
    );
  });

  describe('기수가 없는 동아리', () => {
    it.each<ScheduleType>(['EVENT', 'SESSION'])(
      '%s: 저장할 수 없는 이유를 표시한다',
      (activeTab) => {
        mockCardinals = [];
        renderModal(activeTab, null);
        expect(screen.getByRole('alert')).toHaveTextContent(NO_CARDINAL_MESSAGE);
        expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
      },
    );

    it.each<ScheduleType>(['EVENT', 'SESSION'])(
      '%s: 기수를 아직 불러오지 못했으면 기수가 없다고 안내하지 않는다',
      (activeTab) => {
        mockCardinals = undefined;
        renderModal(activeTab, null);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      },
    );

    it('기수 목록을 불러오는 중이면 기수 추가를 안내하지 않는다', async () => {
      mockCardinals = undefined;
      const { user } = renderModal('EVENT', null);
      await user.click(screen.getByRole('button', { name: '기수 선택' }));
      expect(await screen.findByRole('menuitem', { name: '불러오는 중' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.queryByRole('menuitem', { name: '기수 없음' })).not.toBeInTheDocument();
    });
  });
});
