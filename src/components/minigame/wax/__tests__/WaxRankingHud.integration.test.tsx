import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { WaxRankingHud } from '@/components/minigame/wax/WaxRankingHud';
import { trackWaxRankingView } from '@/lib/analytics/waxEvents';
import { server } from '@/mocks/server';
import type { WaxRanking, WaxRankingEntry } from '@/types/wax';

jest.mock('@/lib/analytics/waxEvents', () => ({ trackWaxRankingView: jest.fn() }));

const RANKINGS_URL = '/api/proxy/minigame/wax/rankings';

function entry(rank: number, name: string, brokenWaxes: number): WaxRankingEntry {
  return { rank, name, brokenWaxes };
}

function ranking(rankings: WaxRankingEntry[]): WaxRanking {
  return {
    period: 'DAILY',
    startDate: '2026-11-29',
    resetAt: '2026-11-30T00:00:00+09:00',
    rankings,
    me: null,
  };
}

function useRankingResponse(data: WaxRanking) {
  server.use(http.get(RANKINGS_URL, () => HttpResponse.json({ code: 200, message: 'ok', data })));
}

async function openModal(brokenNow = 0) {
  const user = userEvent.setup();
  render(<WaxRankingHud brokenNow={brokenNow} onGroupRanking={jest.fn()} />);
  await user.click(screen.getByRole('button', { name: '오늘 랭킹 열기' }));
  return { user, dialog: await screen.findByRole('dialog', { name: '오늘 랭킹' }) };
}

describe('WaxRankingHud (integration)', () => {
  it('처음에는 배지만 보이고 모달은 닫혀 있다', () => {
    render(<WaxRankingHud brokenNow={0} onGroupRanking={jest.fn()} />);

    const trigger = screen.getByRole('button', { name: '오늘 랭킹 열기' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('모달이 열리기 전에는 랭킹을 요청하지 않는다', () => {
    const requested = jest.fn();
    server.use(
      http.get(RANKINGS_URL, () => {
        requested();
        return HttpResponse.json({ code: 200, message: 'ok', data: ranking([]) });
      }),
    );

    render(<WaxRankingHud brokenNow={0} onGroupRanking={jest.fn()} />);

    expect(requested).not.toHaveBeenCalled();
  });

  it('배지를 누르면 상위 3명만 순서대로 보여준다', async () => {
    useRankingResponse(
      ranking([
        entry(1, '수상한 복학생', 23),
        entry(2, 'Player 01', 16),
        entry(3, '출석만 하는 복학생', 6),
        entry(4, '네 번째', 2),
      ]),
    );

    const { dialog } = await openModal();

    const list = await within(dialog).findByRole('list', { name: '오늘 랭킹 상위 3명' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('수상한 복학생23개');
    expect(rows[1]).toHaveTextContent('Player 0116개');
    expect(rows[2]).toHaveTextContent('출석만 하는 복학생6개');
    expect(within(dialog).queryByText('네 번째')).not.toBeInTheDocument();
  });

  it('daily 기간과 기기 토큰으로 요청한다', async () => {
    let params: { period: string | null; token: string | null } | null = null;
    server.use(
      http.get(RANKINGS_URL, ({ request }) => {
        params = {
          period: new URL(request.url).searchParams.get('period'),
          token: request.headers.get('X-Wax-Token'),
        };
        return HttpResponse.json({ code: 200, message: 'ok', data: ranking([]) });
      }),
    );

    await openModal();

    await waitFor(() => expect(params).not.toBeNull());
    expect(params!.period).toBe('DAILY');
    expect(params!.token).toBeTruthy();
  });

  it('이미 깬 기록이 있어도 열자마자 한 번만 요청하고, 열린 동안 깨면 다시 요청한다', async () => {
    const requested = jest.fn();
    server.use(
      http.get(RANKINGS_URL, () => {
        requested();
        return HttpResponse.json({ code: 200, message: 'ok', data: ranking([]) });
      }),
    );
    const user = userEvent.setup();
    const { rerender } = render(<WaxRankingHud brokenNow={3} onGroupRanking={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: '오늘 랭킹 열기' }));
    expect(await screen.findByText(/아직 기록이 없어요/, {}, { timeout: 500 })).toBeInTheDocument();
    expect(requested).toHaveBeenCalledTimes(1);

    rerender(<WaxRankingHud brokenNow={4} onGroupRanking={jest.fn()} />);

    await waitFor(() => expect(requested).toHaveBeenCalledTimes(2));
  });

  it('이번 판에 깬 개수를 내가 몰래 깬 왁뿌볼로 보여준다', async () => {
    useRankingResponse(ranking([]));

    const { dialog } = await openModal(7);

    expect(within(dialog).getByText('내가 몰래 깬 왁뿌볼')).toBeInTheDocument();
    expect(within(dialog).getByText('7')).toBeInTheDocument();
  });

  it('그룹 랭킹 버튼은 그룹이 있는지에 따라 문구가 다르고, 누르면 모달을 닫고 알린다', async () => {
    useRankingResponse(ranking([]));
    const onGroupRanking = jest.fn();
    const user = userEvent.setup();
    const { rerender } = render(<WaxRankingHud brokenNow={0} onGroupRanking={onGroupRanking} />);
    await user.click(screen.getByRole('button', { name: '오늘 랭킹 열기' }));
    expect(trackWaxRankingView).toHaveBeenCalledWith({ view: 'daily', trigger: 'hud' });
    expect(screen.getByRole('button', { name: '친구들과 팀 랭킹 겨루기' })).toBeInTheDocument();

    rerender(<WaxRankingHud brokenNow={0} hasGroup onGroupRanking={onGroupRanking} />);
    await user.click(screen.getByRole('button', { name: '우리 팀 랭킹 보기' }));

    expect(onGroupRanking).toHaveBeenCalledTimes(1);
    // 팀 랭킹을 닫을 때 포커스를 돌려받을 버튼
    expect(onGroupRanking).toHaveBeenCalledWith(
      screen.getByRole('button', { name: '오늘 랭킹 열기' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('불러오는 동안 안내 문구를 보여준다', async () => {
    server.use(http.get(RANKINGS_URL, () => new Promise<never>(() => undefined)));

    const { dialog } = await openModal();

    expect(within(dialog).getByText('불러오는 중…')).toBeInTheDocument();
  });

  it('기록이 없으면 첫 기록 안내를 보여준다', async () => {
    useRankingResponse(ranking([]));

    const { dialog } = await openModal();

    expect(await within(dialog).findByText(/아직 기록이 없어요/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('list')).not.toBeInTheDocument();
  });

  it('요청이 실패하면 오류 문구를 보여준다', async () => {
    server.use(http.get(RANKINGS_URL, () => HttpResponse.json({}, { status: 500 })));

    const { dialog } = await openModal();

    expect(await within(dialog).findByText('랭킹을 불러오지 못했어요.')).toBeInTheDocument();
  });

  it('닫기 버튼을 누르면 모달이 닫힌다', async () => {
    useRankingResponse(ranking([]));

    const { user, dialog } = await openModal();
    await user.click(within(dialog).getByRole('button', { name: '닫기' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('닫으면 포커스가 랭킹 열기 버튼으로 돌아온다', async () => {
    useRankingResponse(ranking([]));

    const { user, dialog } = await openModal();
    await user.click(within(dialog).getByRole('button', { name: '닫기' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '오늘 랭킹 열기' })).toHaveFocus(),
    );
  });

  it('ESC로도 모달이 닫힌다', async () => {
    useRankingResponse(ranking([]));

    const { user } = await openModal();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
