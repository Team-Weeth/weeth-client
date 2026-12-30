import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { WaxRankingDialog } from '@/components/minigame/wax/WaxRankingDialog';
import {
  trackWaxGroupShare,
  trackWaxRankingView,
  trackWaxWeethClick,
} from '@/lib/analytics/waxEvents';
import { createWaxGroup } from '@/lib/apis/waxGroup';
import { server } from '@/mocks/server';
import { mockMatchMedia } from '@/test-utils/browser';
import type { WaxGroupRanking, WaxGroupsRankingEntry, WaxRankingEntry } from '@/types/wax';

jest.mock('@/lib/analytics/waxEvents', () => ({
  trackWaxGroupShare: jest.fn(),
  trackWaxRankingView: jest.fn(),
  trackWaxWeethClick: jest.fn(),
}));

const GROUP_ID = 'a1b2c3d4e5f6';
const GROUPS_URL = '/api/proxy/minigame/wax/groups';

/** 그룹 간 랭킹 응답. 요청한 groupId 기록용 목록 반환 */
function mockGroupsRanking(
  rankings: WaxGroupsRankingEntry[],
  mine: WaxGroupsRankingEntry | null = null,
) {
  const requested: (string | null)[] = [];
  server.use(
    http.get(`${GROUPS_URL}/rankings`, ({ request }) => {
      requested.push(new URL(request.url).searchParams.get('groupId'));
      return HttpResponse.json({
        code: 11603,
        message: 'ok',
        data: { startDate: '2026-12-28', resetAt: '2027-01-04T00:00:00', rankings, mine },
      });
    }),
  );
  return requested;
}

function mockGroupRanking(
  rankings: WaxRankingEntry[],
  me: WaxRankingEntry | null = null,
  totalBrokenWaxes = 0,
) {
  const data: WaxGroupRanking = {
    group: { id: GROUP_ID, name: '컴공 24학번' },
    startDate: '2026-12-28',
    resetAt: '2027-01-04T00:00:00',
    memberCount: 31,
    totalBrokenWaxes,
    rankings,
    me,
  };
  server.use(
    http.get(`${GROUPS_URL}/members/rankings`, () =>
      HttpResponse.json({ code: 11602, message: 'ok', data }),
    ),
  );
}

function renderGroupTab(
  props: { groupId?: string; inGame?: boolean; onGroupCreated?: jest.Mock } = {},
) {
  // userEvent.setup이 navigator.clipboard를 바꾸므로 공유·복사 모킹보다 먼저 호출
  const user = userEvent.setup();
  render(
    <WaxRankingDialog
      open
      tab="GROUP"
      groupId={props.groupId ?? null}
      canCreateAnotherGroup={!props.inGame}
      onTabChange={jest.fn()}
      onCreateGroup={async (name) => {
        const { group, error } = await createWaxGroup(name);
        if (group) props.onGroupCreated?.(group);
        return error;
      }}
      onClose={jest.fn()}
    />,
  );
  return user;
}

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  mockMatchMedia(false);
  mockGroupsRanking([]);
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
});

describe('WaxRankingDialog 그룹 탭 (integration)', () => {
  it('그룹 간 랭킹을 먼저 보여주고 우리 그룹을 표시하며, 그룹 안 순위는 눌러야 펼친다', async () => {
    const requested = mockGroupsRanking(
      [
        { rank: 1, name: '새내기네 팀', memberCount: 7, brokenWaxes: 128 },
        { rank: 2, name: '컴공 24학번', memberCount: 31, brokenWaxes: 90 },
      ],
      { rank: 2, name: '컴공 24학번', memberCount: 31, brokenWaxes: 90 },
    );
    mockGroupRanking([{ rank: 1, name: '복학생', brokenWaxes: 42 }], {
      rank: 31,
      name: '새내기',
      brokenWaxes: 1,
    });
    const user = renderGroupTab({ groupId: GROUP_ID });

    const groups = await screen.findByRole('list', { name: '팀 랭킹' });
    const rows = within(groups).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('1새내기네 팀7명128개');
    expect(rows[1]).toHaveTextContent('2컴공 24학번31명우리 팀90개');
    expect(requested).toEqual([GROUP_ID]);
    await user.click(await screen.findByRole('button', { name: '팀 랭킹 안내' }));
    expect(await screen.findByText('이번 주 2위 · 31명 참여')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('list', { name: '우리 팀 개인 순위' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '개인 순위 보기' }));

    const members = screen.getByRole('list', { name: '우리 팀 개인 순위' });
    expect(within(members).getByRole('listitem')).toHaveTextContent('1복학생42개');
    expect(screen.getByText('내 순위')).toBeInTheDocument();
    expect(trackWaxRankingView).toHaveBeenCalledWith({ view: 'members', trigger: 'tab' });
    await user.click(screen.getByRole('button', { name: '개인 순위 접기' }));
    expect(trackWaxRankingView).toHaveBeenCalledTimes(1);
  });

  it('1~3위에만 왕관을 붙이고 순위 숫자는 화면 낭독기에 남긴다', async () => {
    mockGroupsRanking(
      [1, 2, 3, 4].map((rank) => ({ rank, name: `팀${rank}`, memberCount: 2, brokenWaxes: 9 })),
    );
    renderGroupTab();

    const rows = within(await screen.findByRole('list', { name: '팀 랭킹' })).getAllByRole(
      'listitem',
    );
    // 장식 그림(alt="")이라 presentation 역할로 조회
    expect(rows.map((row) => within(row).queryAllByRole('presentation').length)).toEqual([
      1, 1, 1, 0,
    ]);
    expect(rows[0]).toHaveTextContent(/^1팀1/);
    expect(rows[3]).toHaveTextContent(/^4팀4/);
  });

  it('이번 주 기록이 없어도 우리 팀이 지금까지 깬 전체 개수를 보여준다', async () => {
    mockGroupsRanking([]);
    mockGroupRanking([], null, 1280);
    renderGroupTab({ groupId: GROUP_ID });

    expect(await screen.findByText('지금까지 모두 1,280개 깼어요')).toBeInTheDocument();
  });

  it('아직 깬 왁스가 없으면 전체 개수를 표시하지 않는다', async () => {
    mockGroupsRanking([]);
    mockGroupRanking([]);
    renderGroupTab({ groupId: GROUP_ID });

    expect(await screen.findByText('컴공 24학번')).toBeInTheDocument();
    expect(screen.queryByText(/지금까지 모두/)).not.toBeInTheDocument();
  });

  it('랭킹에 오르는 조건은 안내 아이콘을 눌러야 보여준다', async () => {
    mockGroupsRanking([], null);
    mockGroupRanking([]);
    const user = renderGroupTab({ groupId: GROUP_ID });
    const notice = '2명 이상이 왁스를 깨면 팀 랭킹에 올라가요.';

    const info = await screen.findByRole('button', { name: '팀 랭킹 안내' });
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    await user.click(info);

    expect(await screen.findByText(notice)).toBeInTheDocument();
  });

  it('개인 순위를 펼치면 모달 높이를 유지한 채 우리 그룹으로 스크롤하고, 접으면 되돌린다', async () => {
    mockGroupRanking([{ rank: 1, name: '복학생', brokenWaxes: 42 }]);
    const user = renderGroupTab({ groupId: GROUP_ID });
    const toggle = await screen.findByRole('button', { name: '개인 순위 보기' });
    const area = screen.getByTestId('wax-group-tab');
    // jsdom은 배치를 계산하지 않아 보이는 높이와 우리 그룹의 위치를 직접 지정
    Object.defineProperty(area, 'clientHeight', { value: 460 });
    const rect = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return new DOMRect(0, this === area ? 100 : 345, 0, 0);
      });
    area.scrollTop = 20;

    await user.click(toggle);
    expect(area).toHaveStyle({ height: '460px' });
    expect(area.scrollTop).toBe(253);

    await user.click(screen.getByRole('button', { name: '개인 순위 접기' }));
    expect(area.style.height).toBe('');
    expect(area.scrollTop).toBe(20);
    rect.mockRestore();
  });

  it('우리 그룹이 상위 목록 밖이면 목록 아래에 따로 보여준다', async () => {
    mockGroupsRanking([{ rank: 1, name: '새내기네 팀', memberCount: 7, brokenWaxes: 128 }], {
      rank: 31,
      name: '컴공 24학번',
      memberCount: 2,
      brokenWaxes: 3,
    });
    mockGroupRanking([]);
    renderGroupTab({ groupId: GROUP_ID });

    const mine = await screen.findByRole('list', { name: '우리 팀의 팀 랭킹 순위' });
    expect(mine).toHaveTextContent('31컴공 24학번2명우리 팀3개');
  });

  it('게임 중에도 만들 수 있고, 그룹명이 없으면 입력을 요청한다', async () => {
    const created = jest.fn();
    server.use(
      http.post(GROUPS_URL, async ({ request }) => {
        created(await request.json());
        return HttpResponse.json({
          code: 11601,
          message: 'ok',
          data: { id: GROUP_ID, name: '새내기네 팀' },
        });
      }),
    );
    const onGroupCreated = jest.fn();
    const user = renderGroupTab({ inGame: true, onGroupCreated });
    const create = screen.getByRole('button', { name: '우리만의 랭킹 만들기' });

    await user.click(create);
    expect(screen.getByRole('alert')).toHaveTextContent('팀 이름을 입력해주세요.');
    expect(created).not.toHaveBeenCalled();

    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '새내기네 팀');
    await user.click(create);

    await waitFor(() =>
      expect(onGroupCreated).toHaveBeenCalledWith({ id: GROUP_ID, name: '새내기네 팀' }),
    );
    expect(created).toHaveBeenCalledWith({ name: '새내기네 팀' });
  });

  it('PC에서는 그룹 링크를 복사한다', async () => {
    mockGroupRanking([]);
    const user = renderGroupTab({ groupId: GROUP_ID });
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    await user.click(await screen.findByRole('button', { name: '팀 링크 공유하기' }));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/play/wax?group=${GROUP_ID}`);
    expect(trackWaxGroupShare).toHaveBeenCalledWith({ method: 'copy' });
  });

  it('터치 기기에서 공유 창을 닫으면 링크를 복사하지 않는다', async () => {
    mockGroupRanking([]);
    const user = renderGroupTab({ groupId: GROUP_ID });
    await screen.findByText('컴공 24학번');
    mockMatchMedia(true);
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    const share = jest.fn().mockRejectedValue(new DOMException('취소', 'AbortError'));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });

    await user.click(screen.getByRole('button', { name: '팀 링크 공유하기' }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(share.mock.calls[0][0].url).toContain(`group=${GROUP_ID}`);
    expect(writeText).not.toHaveBeenCalled();
    expect(trackWaxGroupShare).toHaveBeenCalledWith({ method: 'native' });
  });

  it('Weeth 링크는 동아리 생성으로 보내고 그룹 위치를 알린다', async () => {
    mockGroupRanking([]);
    const user = renderGroupTab({ groupId: GROUP_ID });
    const link = await screen.findByRole('link', { name: 'Weeth에서 우리 모임 관리하기' });

    expect(link).toHaveAttribute('href', expect.stringMatching(/intent=create.*utm_content=group/));
    await user.click(link);
    expect(trackWaxWeethClick).toHaveBeenCalledWith({ placement: 'group' });
  });

  it('규칙에 맞지 않는 이름은 서버에 보내지 않고 이유를 보여준다', async () => {
    const requested = jest.fn();
    server.use(
      http.post(GROUPS_URL, () => {
        requested();
        return HttpResponse.json({});
      }),
    );
    const user = renderGroupTab();
    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '컴공!');
    await user.click(screen.getByRole('button', { name: '우리만의 랭킹 만들기' }));

    expect(screen.getByRole('alert')).toHaveTextContent('2~20자의 한글·영문·숫자');
    expect(requested).not.toHaveBeenCalled();
  });

  it('하루 한도를 넘으면 서버 문구를 보여주고 다시 누를 수 있다', async () => {
    server.use(
      http.post(GROUPS_URL, () =>
        HttpResponse.json(
          { code: 21603, message: '오늘은 팀을 더 만들 수 없습니다.', data: null },
          { status: 429 },
        ),
      ),
    );
    const onGroupCreated = jest.fn();
    const user = renderGroupTab({ onGroupCreated });
    await user.type(screen.getByRole('textbox', { name: '팀 이름' }), '컴공');
    await user.click(screen.getByRole('button', { name: '우리만의 랭킹 만들기' }));

    expect(await screen.findByText('오늘은 팀을 더 만들 수 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '우리만의 랭킹 만들기' })).toBeEnabled();
    expect(onGroupCreated).not.toHaveBeenCalled();
  });

  it('게임 중에는 그룹을 바꿔 만들 수 없다', async () => {
    mockGroupRanking([]);
    renderGroupTab({ groupId: GROUP_ID, inGame: true });

    await screen.findByText('컴공 24학번');
    expect(screen.queryByRole('button', { name: '다른 팀 만들기' })).not.toBeInTheDocument();
  });
});
