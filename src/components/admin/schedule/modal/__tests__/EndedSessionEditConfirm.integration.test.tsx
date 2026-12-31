import type { ReactElement } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MobileSessionEditPage } from '@/components/admin/schedule/general/MobileSessionEditPage';
import { EditSessionModal } from '@/components/admin/schedule/modal/EditSessionModal';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));
jest.mock('@/stores/useToastStore', () => ({
  toast: jest.fn(),
  toastError: jest.fn(),
  toastSuccess: jest.fn(),
}));

const CONFIRM_TITLE = '종료된 세션이 포함되어 있어요';

const ENDED_SESSION: AdminSession = {
  id: 3,
  cardinal: 7,
  title: '지난 모임',
  start: '2020-06-04T19:00:00',
  end: '2020-06-04T21:00:00',
  status: 'COMPLETED',
};
const GROUP = { groupId: 5, sessions: [ENDED_SESSION] } as unknown as AdminSessionGroup;

const onClose = jest.fn();

const FORMS: [string, ReactElement][] = [
  [
    'PC 모달',
    <EditSessionModal
      key="pc"
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      target={ENDED_SESSION}
      parentGroup={GROUP}
    />,
  ],
  [
    '모바일 페이지',
    <MobileSessionEditPage
      key="mobile"
      sessionId={ENDED_SESSION.id}
      isRecurring
      isChildOfRecurringGroup
      groupId={5}
      recurrenceType="WEEKLY"
      canChangeRecurrenceType
      onClose={onClose}
    />,
  ],
];

describe('종료된 세션 수정 확인', () => {
  const requests: URLSearchParams[] = [];

  beforeEach(() => {
    requests.length = 0;
    onClose.mockClear();
    server.use(
      http.get('/api/proxy/admin/clubs/:clubId/schedules/:id', () =>
        HttpResponse.json({
          code: 200,
          message: '성공',
          data: { ...ENDED_SESSION, type: 'SESSION', description: '', location: '' },
        }),
      ),
      http.patch('/api/proxy/admin/clubs/:clubId/sessions/:id', ({ request }) => {
        requests.push(new URL(request.url).searchParams);
        return HttpResponse.json({ code: 200, message: '성공', data: null });
      }),
    );
  });

  it.each(FORMS)('%s: 취소하면 입력값을 유지하고, 동의하면 저장 후 닫는다', async (_, form) => {
    render(form, { wrapper: createWrapper(createQueryClient()) });
    const user = userEvent.setup();
    const title = await screen.findByDisplayValue('지난 모임');
    await user.clear(title);
    await user.type(title, '바뀐 모임');
    const saveThisOnly = async () => {
      await user.click(screen.getByRole('button', { name: '저장' }));
      await user.click(await screen.findByRole('button', { name: '이 세션 일정만 저장' }));
      await screen.findByRole('alertdialog', { name: CONFIRM_TITLE });
    };

    await saveThisOnly();
    await user.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog', { name: CONFIRM_TITLE })).not.toBeInTheDocument(),
    );
    expect(requests).toHaveLength(0);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('바뀐 모임')).toBeInTheDocument();

    await saveThisOnly();
    await user.click(screen.getByRole('button', { name: '수정' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(requests).toHaveLength(1);
    expect(requests[0].get('scope')).toBe('THIS_ONLY');
    expect(requests[0].get('force')).toBe('true');
  });
});
