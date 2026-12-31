import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { FeedbackChat } from '@/components/feedback/FeedbackChat';
import { FeedbackForm } from '@/components/mypage/feedback/FeedbackForm';
import { server } from '@/mocks/server';
import { useFeedbackChatStore } from '@/stores/useFeedbackChatStore';
import { mockMatchMedia } from '@/test-utils/browser';
import { leaveForSessionExpired, resetDrafts } from '@/test-utils/draft';
import { createQueryClient, createWrapper } from '@/test-utils/query';

jest.mock('@/lib/auth/sessionExpired', () => ({ isLeavingForSessionExpired: jest.fn() }));
jest.mock('@/stores/useClubStore', () => ({ useClubId: () => 'club-1' }));

function Chat() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>열기</button>
      <FeedbackChat clubId="club-1" open={open} onOpenChange={setOpen} />
    </>
  );
}

const renderWithQuery = (ui: React.ReactElement) =>
  render(ui, { wrapper: createWrapper(createQueryClient()) });
const getChatInput = () => screen.getByRole('textbox', { name: '서비스 피드백 입력' });

/** 새로고침처럼 메모리에만 있는 대화까지 비워진 상태로 이동 */
function leaveChat(unmount: () => void) {
  leaveForSessionExpired(unmount);
  useFeedbackChatStore.getState().reset();
}

describe('피드백 입력값 보존', () => {
  beforeEach(() => {
    resetDrafts();
    mockMatchMedia(false);
    useFeedbackChatStore.getState().reset();
  });

  it('폼 페이지의 내용을 복원한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithQuery(<FeedbackForm onSubmitted={jest.fn()} />);
    await user.type(screen.getByRole('textbox'), '의견');
    leaveForSessionExpired(unmount);

    renderWithQuery(<FeedbackForm onSubmitted={jest.fn()} />);

    expect(screen.getByRole('textbox')).toHaveValue('의견');
  });

  it('채팅에 입력하던 내용을 복원하고 패널을 다시 연다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithQuery(<Chat />);
    await user.click(screen.getByText('열기'));
    await user.type(getChatInput(), '쓰던 의견');
    leaveChat(unmount);

    renderWithQuery(<Chat />);

    expect(getChatInput()).toHaveValue('쓰던 의견');
  });

  it('전송하지 못한 메시지를 다시 보낼 수 있는 상태로 복원한다', async () => {
    server.use(
      http.post('/api/proxy/clubs/:clubId/feedbacks', () =>
        HttpResponse.json({ code: 400, message: 'error', data: null }, { status: 400 }),
      ),
    );
    const user = userEvent.setup();
    const { unmount } = renderWithQuery(<Chat />);
    await user.click(screen.getByText('열기'));
    await user.type(getChatInput(), '못 보낸 의견{Enter}');
    expect(getChatInput()).toHaveValue('');
    leaveChat(unmount);

    renderWithQuery(<Chat />);

    expect(await screen.findByText('못 보낸 의견')).toBeInTheDocument();
    expect(useFeedbackChatStore.getState().conversations['club-1']).toEqual([
      expect.objectContaining({ content: '못 보낸 의견', status: 'failed' }),
    ]);
  });

  it('패널을 닫으면 입력하던 내용을 버린다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<Chat />);
    await user.click(screen.getByText('열기'));
    await user.type(getChatInput(), '버릴 의견');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(sessionStorage).toHaveLength(0);
    await user.click(screen.getByText('열기'));
    expect(getChatInput()).toHaveValue('');
  });

  it('전송에 성공한 메시지는 표시 지연 중에 만료돼도 실패로 복원하지 않는다', async () => {
    server.use(
      http.post('/api/proxy/clubs/:clubId/feedbacks', () =>
        HttpResponse.json({ code: 200, message: '성공', data: null }),
      ),
    );
    const user = userEvent.setup();
    const { unmount } = renderWithQuery(<Chat />);
    await user.click(screen.getByText('열기'));
    await user.type(getChatInput(), '보낸 의견{Enter}');
    await waitFor(() =>
      expect(useFeedbackChatStore.getState().conversations['club-1'][0]).toMatchObject({
        status: 'sending',
        isDelivered: true,
      }),
    );
    leaveChat(unmount);

    renderWithQuery(<Chat />);

    expect(screen.queryByText('보낸 의견')).not.toBeInTheDocument();
    expect(useFeedbackChatStore.getState().conversations['club-1']).toBeUndefined();
  });
});
