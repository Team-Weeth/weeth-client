import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaxExitDialog } from '@/components/minigame/wax/WaxExitDialog';
import { WaxGame } from '@/components/minigame/wax/WaxGame';
import { useWaxConnection } from '@/hooks/useWaxConnection';
import {
  trackWaxGroupCreate,
  trackWaxJoin,
  trackWaxRankingView,
  trackWaxWeethClick,
} from '@/lib/analytics/waxEvents';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { toastError, toastWarning } from '@/stores/useToastStore';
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
jest.mock('@/stores/useToastStore', () => ({
  ...jest.requireActual('@/stores/useToastStore'),
  toastError: jest.fn(),
  toastWarning: jest.fn(),
}));
jest.mock('@/hooks/useWaxConnection', () => ({ useWaxConnection: jest.fn() }));
jest.mock('@/lib/analytics/waxEvents', () => ({
  trackWaxGroupCreate: jest.fn(),
  trackWaxGroupShare: jest.fn(),
  trackWaxJoin: jest.fn(),
  trackWaxRankingView: jest.fn(),
  trackWaxWeethClick: jest.fn(),
}));

function mockConnection(myId: string | null, enter = jest.fn()) {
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
    enter,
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
  window.localStorage.clear();
  window.history.replaceState(null, '', '/play/wax');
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
    expect(trackWaxJoin).toHaveBeenCalledWith({ entry, group: 'none' });
  });
});

describe('WaxGame 자유 그룹', () => {
  const GROUP_ID = 'a1b2c3d4e5f6';
  const RANKING_URL = '/api/proxy/minigame/wax/groups/members/rankings';

  function useGroupRanking() {
    server.use(
      http.get('/api/proxy/minigame/wax/groups/rankings', () =>
        HttpResponse.json({
          code: 11603,
          message: 'ok',
          data: {
            startDate: '2026-12-28',
            resetAt: '2027-01-04T00:00:00',
            rankings: [],
            mine: null,
          },
        }),
      ),
      http.get(RANKING_URL, ({ request }) =>
        HttpResponse.json({
          code: 11602,
          message: 'ok',
          data: {
            group: { id: new URL(request.url).searchParams.get('groupId'), name: '컴공 24학번' },
            startDate: '2026-12-28',
            resetAt: '2027-01-04T00:00:00',
            memberCount: 1,
            totalBrokenWaxes: 42,
            rankings: [{ rank: 1, name: '복학생', brokenWaxes: 42 }],
            me: null,
          },
        }),
      ),
    );
  }

  it('그룹 링크로 들어오면 그 그룹으로 연결하고, 다음 방문을 위해 저장한다', async () => {
    useGroupRanking();
    window.history.replaceState(null, '', `/play/wax?group=${GROUP_ID}`);
    mockConnection('me');
    render(<WaxGame />);

    expect(await screen.findByRole('button', { name: '컴공 24학번 랭킹' })).toBeInTheDocument();
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
  });

  it('없는 그룹이면 안내하고 저장된 그룹을 지운다', async () => {
    server.use(
      http.get(RANKING_URL, () =>
        HttpResponse.json({ code: 21600, message: '없음', data: null }, { status: 404 }),
      ),
    );
    window.localStorage.setItem('wax:group', GROUP_ID);
    mockConnection(null);
    render(<WaxGame />);

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(expect.stringContaining('없거나 사라진 팀')),
    );
    expect(useWaxConnection).toHaveBeenLastCalledWith(null);
    expect(window.localStorage.getItem('wax:group')).toBeNull();
  });

  it('서버 오류로 확인하지 못하면 그룹을 유지한다', async () => {
    const requested = jest.fn();
    server.use(
      http.get(RANKING_URL, () => {
        requested();
        return HttpResponse.json({ code: 1, message: '오류', data: null }, { status: 500 });
      }),
    );
    window.localStorage.setItem('wax:group', GROUP_ID);
    mockConnection(null);
    render(<WaxGame />);
    await waitFor(() => expect(requested).toHaveBeenCalled());

    expect(await screen.findByRole('button', { name: '우리 팀 랭킹' })).toBeInTheDocument();
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
  });

  it('저장된 팀이 없으면 링크의 팀을 확인하지 못해도 다음 방문을 위해 저장한다', async () => {
    server.use(
      http.get(RANKING_URL, () =>
        HttpResponse.json({ code: 1, message: '오류', data: null }, { status: 500 }),
      ),
    );
    window.history.replaceState(null, '', '/play/wax?group=ffffffffffff');
    mockConnection(null);
    render(<WaxGame />);

    await waitFor(() => expect(window.localStorage.getItem('wax:group')).toBe('ffffffffffff'));
    expect(useWaxConnection).toHaveBeenLastCalledWith('ffffffffffff');
  });

  it('다른 그룹 링크로 들어와 새 그룹을 만들면 새로고침해도 새 그룹을 쓴다', async () => {
    const created = 'ffffffffffff';
    useGroupRanking();
    server.use(
      http.post('/api/proxy/minigame/wax/groups', () =>
        HttpResponse.json({ code: 11601, message: 'ok', data: { id: created, name: '새 팀' } }),
      ),
    );
    window.history.replaceState(null, '', `/play/wax?group=${GROUP_ID}`);
    const user = userEvent.setup();
    mockConnection(null);
    const { unmount } = render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '컴공 24학번 랭킹' }));
    await user.click(await screen.findByRole('button', { name: '다른 팀 만들기' }));
    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '새 팀');
    await user.click(screen.getByRole('button', { name: '우리만의 랭킹 만들기' }));
    await waitFor(() => expect(useWaxConnection).toHaveBeenLastCalledWith(created));

    unmount();
    const { rerender } = render(<WaxGame />);
    await waitFor(() => expect(useWaxConnection).toHaveBeenLastCalledWith(created));
    mockConnection('me');
    rerender(<WaxGame />);

    expect(trackWaxJoin).toHaveBeenCalledWith({ entry: 'public', group: 'saved' });
    expect(window.localStorage.getItem('wax:group')).toBe(created);
  });

  const INVITED_ID = 'ffffffffffff';

  /** 저장된 그룹이 있는 채로 다른 그룹 링크를 연 상황. status로 링크 그룹의 조회 결과 지정 */
  function openInvite(status = 200, savedStatus = 200, ready = Promise.resolve()) {
    server.use(
      http.get(RANKING_URL, async ({ request }) => {
        await ready;
        const id = new URL(request.url).searchParams.get('groupId');
        const code = id === INVITED_ID ? status : savedStatus;
        if (code !== 200)
          return HttpResponse.json({ code: 1, message: '오류', data: null }, { status: code });
        return HttpResponse.json({
          code: 11602,
          message: 'ok',
          data: {
            group: { id, name: id === INVITED_ID ? '새내기네 팀' : '컴공 24학번' },
            startDate: '2026-12-28',
            resetAt: '2027-01-04T00:00:00',
            memberCount: 1,
            totalBrokenWaxes: 0,
            rankings: [],
            me: null,
          },
        });
      }),
    );
    window.localStorage.setItem('wax:group', GROUP_ID);
    window.history.replaceState(null, '', `/play/wax?group=${INVITED_ID}`);
    mockConnection(null);
    return render(<WaxGame />);
  }

  it('이미 팀이 있으면 다른 팀 링크로 바로 바꾸지 않고, 바꾸기를 눌러야 바꾼다', async () => {
    const user = userEvent.setup();
    openInvite();
    const dialog = await screen.findByRole('alertdialog', { name: '초대받은 팀으로 바꿀까요?' });
    expect(dialog).toHaveTextContent('지금 팀: 컴공 24학번');
    expect(dialog).toHaveTextContent('초대받은 팀: 새내기네 팀');
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);

    await user.click(screen.getByRole('button', { name: '팀 바꾸기' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useWaxConnection).toHaveBeenLastCalledWith(INVITED_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(INVITED_ID);
  });

  it.each(['지금 팀 유지하기', 'ESC'])(
    '%s로 닫으면 원래 팀을 쓰고 다시 묻지 않는다',
    async (how) => {
      const user = userEvent.setup();
      openInvite();
      await screen.findByRole('alertdialog');
      if (how === 'ESC') await user.keyboard('{Escape}');
      else await user.click(screen.getByRole('button', { name: how }));

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
      expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
      expect(window.location.search).toBe('');
    },
  );

  it.each([
    [404, '없거나 사라진 팀'],
    [500, '초대받은 팀을 확인하지 못했어요'],
  ])('링크의 팀 조회가 %s이면 묻지 않고 안내한 뒤 원래 팀을 쓴다', async (status, message) => {
    openInvite(status);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining(message)));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
  });

  it('닉네임을 정하는 중에 확인이 끝나면 닉네임 창을 숨기고 물은 뒤, 적던 닉네임 그대로 돌아온다', async () => {
    const user = userEvent.setup();
    let release = () => {};
    openInvite(200, 200, new Promise<void>((resolve) => (release = resolve)));
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    await user.clear(screen.getByRole('textbox', { name: '닉네임' }));
    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '왁뿌왕');
    release();

    await screen.findByRole('alertdialog');
    expect(screen.queryByRole('dialog', { name: '닉네임 정하기', hidden: true })).toBeNull();
    await user.click(screen.getByRole('button', { name: '팀 바꾸기' }));

    expect(screen.getByRole('textbox', { name: '닉네임' })).toHaveValue('왁뿌왕');
    expect(screen.getByRole('dialog')).toHaveTextContent('새내기네 팀');
  });

  it('닉네임을 정하는 중에 유지하기로 답하면, 창을 닫아 이전 기록으로 돌아가도 링크가 되살아나지 않는다', async () => {
    const user = userEvent.setup();
    let release = () => {};
    openInvite(200, 200, new Promise<void>((resolve) => (release = resolve)));
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    release();
    await user.click(await screen.findByRole('button', { name: '지금 팀 유지하기' }));
    const wentBack = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    );
    await user.click(screen.getByRole('button', { name: '닫기' }));
    await act(async () => void (await wentBack));

    expect(window.location.search).toBe('');
  });

  it('랭킹 창을 보는 중에 확인이 끝나면 적던 팀 이름을 지우지 않고, 창을 닫은 뒤에 묻는다', async () => {
    const user = userEvent.setup();
    let release = () => {};
    openInvite(200, 200, new Promise<void>((resolve) => (release = resolve)));
    await user.click(await screen.findByRole('button', { name: '랭킹 보기' }));
    release();
    // 두 팀의 조회가 모두 끝날 때까지 대기
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '왁뿌볼 랭킹' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '왁뿌볼 랭킹', hidden: true })).toBeNull();
  });

  it('확인이 끝나기 전에 입장했으면 묻지 않고, 지금 팀으로 기록된다고 안내한다', async () => {
    const user = userEvent.setup();
    let release = () => {};
    openInvite(200, 200, new Promise<void>((resolve) => (release = resolve)));
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    await user.click(screen.getByRole('button', { name: '팀으로 시작하기' }));
    release();

    await waitFor(() =>
      expect(toastWarning).toHaveBeenCalledWith(expect.stringContaining('지금 팀으로 기록')),
    );
    expect(toastWarning).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
  });

  it('원래 팀이 사라졌으면 묻지 않고 링크의 팀을 쓴다', async () => {
    openInvite(200, 404);

    await waitFor(() => expect(useWaxConnection).toHaveBeenLastCalledWith(INVITED_ID));
    expect(window.localStorage.getItem('wax:group')).toBe(INVITED_ID);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
  });

  function useGroupCreation(delay?: Promise<void>) {
    server.use(
      http.post('/api/proxy/minigame/wax/groups', async () => {
        await delay;
        return HttpResponse.json({
          code: 11601,
          message: 'ok',
          data: { id: GROUP_ID, name: '컴공 24학번' },
        });
      }),
    );
  }

  it('닉네임 모달에서 그룹을 만들고 시작하면 그 그룹으로 바로 입장한다', async () => {
    useGroupRanking();
    useGroupCreation();
    const enter = jest.fn();
    const user = userEvent.setup();
    mockConnection(null, enter);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    await user.type(await screen.findByRole('textbox', { name: '닉네임' }), '새내기');
    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '컴공 24학번');
    await user.click(screen.getByRole('button', { name: '팀 만들고 시작하기' }));

    await waitFor(() => expect(enter).toHaveBeenCalledWith('새내기', GROUP_ID));
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
    expect(trackWaxGroupCreate).toHaveBeenCalledWith({ entry: 'public' });
  });

  it('그룹을 만드는 사이 모달을 닫으면 입장시키지 않는다', async () => {
    let finish = () => undefined as void;
    useGroupRanking();
    useGroupCreation(new Promise<void>((resolve) => (finish = resolve)));
    const enter = jest.fn();
    const user = userEvent.setup();
    mockConnection(null, enter);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    await user.type(await screen.findByRole('textbox', { name: '팀 이름' }), '컴공');
    await user.click(screen.getByRole('button', { name: '팀 만들고 시작하기' }));
    await user.click(screen.getByRole('button', { name: '닫기' }));
    finish();

    await waitFor(() => expect(trackWaxGroupCreate).toHaveBeenCalled());
    expect(enter).not.toHaveBeenCalled();
  });

  it('만들다가 돌아간 팀은 늦게 만들어져도 원래 팀을 바꾸지 않는다', async () => {
    let finish = () => undefined as void;
    useGroupRanking();
    server.use(
      http.post('/api/proxy/minigame/wax/groups', async () => {
        await new Promise<void>((resolve) => (finish = resolve));
        return HttpResponse.json({
          code: 11601,
          message: 'ok',
          data: { id: 'ffffffffffff', name: '늦은 팀' },
        });
      }),
    );
    window.localStorage.setItem('wax:group', GROUP_ID);
    const user = userEvent.setup();
    mockConnection(null);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '컴공 24학번 랭킹' }));
    await user.click(await screen.findByRole('button', { name: '다른 팀 만들기' }));
    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '늦은 팀');
    await user.click(screen.getByRole('button', { name: '우리만의 랭킹 만들기' }));
    await user.click(screen.getByRole('button', { name: '돌아가기' }));
    finish();

    await waitFor(() => expect(trackWaxGroupCreate).toHaveBeenCalled());
    expect(useWaxConnection).toHaveBeenLastCalledWith(GROUP_ID);
    expect(window.localStorage.getItem('wax:group')).toBe(GROUP_ID);
  });

  it('닉네임 모달에서 만들던 팀이 늦게 만들어져도, 그 뒤에 만든 팀을 유지한다', async () => {
    const newer = 'ffffffffffff';
    let finishFirst = () => undefined as void;
    useGroupRanking();
    server.use(
      http.post('/api/proxy/minigame/wax/groups', async ({ request }) => {
        const { name } = (await request.json()) as { name: string };
        if (name === '먼저') await new Promise<void>((resolve) => (finishFirst = resolve));
        return HttpResponse.json({
          code: 11601,
          message: 'ok',
          data: { id: name === '먼저' ? GROUP_ID : newer, name },
        });
      }),
    );
    const user = userEvent.setup();
    mockConnection(null);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '소리 켜고 입장하기' }));
    await user.type(await screen.findByRole('textbox', { name: '팀 이름' }), '먼저');
    await user.click(screen.getByRole('button', { name: '팀 만들고 시작하기' }));
    await user.click(screen.getByRole('button', { name: '닫기' }));

    await user.click(await screen.findByRole('button', { name: '랭킹 보기' }));
    await user.click(await screen.findByRole('tab', { name: '팀' }));
    await user.type(await screen.findByRole('textbox', { name: '팀 이름' }), '나중');
    await user.click(screen.getByRole('button', { name: '우리만의 랭킹 만들기' }));
    await waitFor(() => expect(useWaxConnection).toHaveBeenLastCalledWith(newer));
    finishFirst();

    await waitFor(() => expect(trackWaxGroupCreate).toHaveBeenCalledTimes(2));
    expect(useWaxConnection).toHaveBeenLastCalledWith(newer);
    expect(window.localStorage.getItem('wax:group')).toBe(newer);
  });

  it('랭킹 창을 닫으면 열었던 버튼으로 포커스가 돌아온다', async () => {
    const user = userEvent.setup();
    mockConnection(null);
    render(<WaxGame />);
    const open = await screen.findByRole('button', { name: '랭킹 보기' });
    await user.click(open);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(open).toHaveFocus());
  });

  it('랭킹 창을 열 때 보인 탭과 직접 누른 탭을 구분해 알린다', async () => {
    useGroupRanking();
    const user = userEvent.setup();
    mockConnection(null);
    render(<WaxGame />);
    await user.click(await screen.findByRole('button', { name: '랭킹 보기' }));
    await user.click(await screen.findByRole('tab', { name: '팀' }));

    expect(jest.mocked(trackWaxRankingView).mock.calls).toEqual([
      [{ view: 'daily', trigger: 'open' }],
      [{ view: 'group', trigger: 'tab' }],
    ]);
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

    await user.click(await screen.findByRole('button', { name: '혼자 시작하기' }));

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
