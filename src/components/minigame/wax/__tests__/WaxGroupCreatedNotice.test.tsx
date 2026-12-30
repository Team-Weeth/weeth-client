import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaxGroupCreatedNotice } from '@/components/minigame/wax/WaxGroupCreatedNotice';
import { mockMatchMedia } from '@/test-utils/browser';

jest.mock('@/lib/analytics/waxEvents', () => ({ trackWaxGroupShare: jest.fn() }));

const GROUP = { id: 'a1b2c3d4e5f6', name: '새내기네 팀' };

describe('WaxGroupCreatedNotice', () => {
  beforeEach(() => mockMatchMedia(false));

  it('그룹 링크를 공유하고 안내를 닫는다', async () => {
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    const onClose = jest.fn();
    render(<WaxGroupCreatedNotice group={GROUP} onClose={onClose} />);
    expect(screen.getByText('새내기네 팀')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '팀 링크 공유하기' }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/play/wax?group=${GROUP.id}`,
      ),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('복사에 실패하면 다시 공유할 수 있게 안내를 유지한다', async () => {
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error());
    const onClose = jest.fn();
    render(<WaxGroupCreatedNotice group={GROUP} onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: '팀 링크 공유하기' }));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('공유 창을 취소하면 안내를 유지한다', async () => {
    const user = userEvent.setup();
    mockMatchMedia(true);
    const share = jest.fn().mockRejectedValue(new DOMException('취소', 'AbortError'));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const onClose = jest.fn();
    render(<WaxGroupCreatedNotice group={GROUP} onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: '팀 링크 공유하기' }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('공유하지 않고 닫을 수 있다', async () => {
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    const onClose = jest.fn();
    render(<WaxGroupCreatedNotice group={GROUP} onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: '공유 안내 닫기' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
  });
});
