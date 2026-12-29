import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaxExitDialog } from '@/components/minigame/wax/WaxExitDialog';
import { WaxGame } from '@/components/minigame/wax/WaxGame';
import { useWaxConnection } from '@/hooks/useWaxConnection';
import { trackWaxJoin, trackWaxWeethClick } from '@/lib/analytics/waxEvents';
import { mockMatchMedia, stubLayoutObservers } from '@/test-utils/browser';

jest.mock('next/dynamic', () => () => () => null);
jest.mock('@/components/minigame/wax/WaxCharacter', () => ({
  preloadWaxCharacters: () => Promise.resolve(),
}));
jest.mock('@/lib/minigame/waxAudio', () => ({
  WaxAudio: class {
    enable = () => Promise.resolve();
    close = () => undefined;
    resume = () => undefined;
  },
}));
jest.mock('@/hooks/useWaxConnection', () => ({ useWaxConnection: jest.fn() }));
jest.mock('@/lib/analytics/waxEvents', () => ({
  trackWaxJoin: jest.fn(),
  trackWaxWeethClick: jest.fn(),
}));

function mockConnection(myId: string | null) {
  jest.mocked(useWaxConnection).mockReturnValue({
    state: null,
    latest: { current: null },
    layout: null,
    myId,
    worldId: null,
    idleTimeoutMs: 300_000,
    lastActiveAt: { current: 0 },
    reportActivity: jest.fn(),
    status: 'idle',
    error: '',
    errorCode: null,
    clearError: jest.fn(),
    suggestion: null,
    nameError: '',
    join: jest.fn(),
    prepare: jest.fn(),
    enter: jest.fn(),
    cancelNaming: jest.fn(),
    sendMove: jest.fn(),
    sit: jest.fn(),
    stand: jest.fn(),
    emote: jest.fn(),
    pressing: false,
    startPress: jest.fn(),
    stopPress: jest.fn(),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMatchMedia(false);
  stubLayoutObservers();
});

describe('WaxGame 입장 이벤트', () => {
  it.each([
    [false, 'public'],
    [true, 'club'],
  ] as const)('embedded=%s이면 %s 입장으로, 재접속해도 한 번만 보낸다', async (embedded, entry) => {
    mockConnection(null);
    const { rerender } = render(<WaxGame embedded={embedded} />);
    await act(async () => undefined);
    expect(trackWaxJoin).not.toHaveBeenCalled();

    for (const id of ['a', null, 'b']) {
      mockConnection(id);
      rerender(<WaxGame embedded={embedded} />);
    }

    expect(trackWaxJoin).toHaveBeenCalledTimes(1);
    expect(trackWaxJoin).toHaveBeenCalledWith({ entry });
  });
});

describe('WaxGame Weeth 링크', () => {
  // jsdom에는 dialog의 showModal이 없다.
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  });

  it('교실 배지와 도움말 링크를 utm_content와 placement로 구분한다', async () => {
    const user = userEvent.setup();
    mockConnection(null);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: /입장/ }));

    await user.click(await screen.findByRole('button', { name: '출석하기' }));

    const badge = await screen.findByRole('link', { name: 'Weeth 알아보기' });
    expect(badge).toHaveAttribute('href', expect.stringContaining('utm_content=badge'));
    await user.click(badge);
    expect(trackWaxWeethClick).toHaveBeenLastCalledWith({ placement: 'badge' });

    await user.click(screen.getByRole('button', { name: '도움말' }));
    const help = screen.getByRole('link', { name: '누가 만들었지?' });
    expect(help).toHaveAttribute('href', expect.stringContaining('utm_content=help'));
    await user.click(help);
    expect(trackWaxWeethClick).toHaveBeenLastCalledWith({ placement: 'help' });
    expect(trackWaxWeethClick).toHaveBeenCalledTimes(2);
  });
});

describe('WaxExitDialog', () => {
  it('Weeth로 이동하기 전에 클릭을 알린다', async () => {
    const user = userEvent.setup();
    let hashAtClick: string | undefined;
    const onWeethClick = jest.fn(() => {
      hashAtClick = window.location.hash;
    });
    render(
      <WaxExitDialog
        open
        weethUrl="#weeth"
        onWeethClick={onWeethClick}
        onStay={jest.fn()}
        onLeave={jest.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Weeth 알아보기' }));

    expect(onWeethClick).toHaveBeenCalledTimes(1);
    expect(hashAtClick).toBe('');
    expect(window.location.hash).toBe('#weeth');
  });
});
