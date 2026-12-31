'use client';

import { useEffect, useState, type RefObject } from 'react';
import { WaxGroupTab } from '@/components/minigame/wax/WaxGroupTab';
import { WaxRankingRow } from '@/components/minigame/wax/WaxRankingRow';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { waxRankingApi } from '@/lib/apis/waxRanking';
import { waxDeviceToken } from '@/lib/minigame/waxIdentity';
import type { WaxRanking, WaxRankingPeriod } from '@/types/wax';

export type WaxRankingTab = WaxRankingPeriod | 'GROUP';

const TABS: { value: WaxRankingTab; label: string }[] = [
  { value: 'DAILY', label: '오늘' },
  { value: 'WEEKLY', label: '이번 주' },
  { value: 'GROUP', label: '팀' },
];

/** 어느 기간을 불러온 결과인지 함께 둔다. 지금 보는 기간과 다르면 불러오는 중으로 본다. 실패면 ranking이 null이다. */
type Loaded = { period: WaxRankingPeriod; ranking: WaxRanking | null };

/** 일간·주간 랭킹. 불러올 때마다 기기 토큰으로 내 순위도 함께 조회 */
function PeriodRanking({ period }: { period: WaxRankingPeriod }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let cancelled = false;
    waxRankingApi
      .get(period, waxDeviceToken())
      .then((response) => !cancelled && setLoaded({ period, ranking: response.data.data }))
      .catch(() => !cancelled && setLoaded({ period, ranking: null }));
    return () => {
      cancelled = true;
    };
  }, [period]);

  const current = loaded?.period === period ? loaded : null;
  const ranking = current?.ranking ?? null;
  const load = { status: !current ? 'loading' : ranking ? 'done' : 'error' };
  const meInTop = ranking?.me && ranking.rankings.some((entry) => entry.rank === ranking.me?.rank);

  return (
    <div className="flex max-h-[min(420px,calc(100dvh-280px))] min-h-[120px] flex-col gap-200 overflow-y-auto pt-400">
      {load.status === 'loading' && (
        <p className="typo-body2 text-text-alternative py-600 text-center">불러오는 중…</p>
      )}
      {load.status === 'error' && (
        <p className="typo-body2 text-state-error py-600 text-center">랭킹을 불러오지 못했어요.</p>
      )}
      {ranking && ranking.rankings.length === 0 && (
        <p className="typo-body2 text-text-alternative py-600 text-center">
          아직 기록이 없어요.
          <br />첫 기록의 주인공이 되어보세요!
        </p>
      )}
      {ranking && ranking.rankings.length > 0 && (
        <ol className="flex flex-col gap-200" aria-label="순위">
          {ranking.rankings.map((entry) => (
            <WaxRankingRow key={entry.rank} entry={entry} mine={entry.rank === ranking.me?.rank} />
          ))}
        </ol>
      )}
      {ranking?.me && !meInTop && (
        <div className="flex flex-col gap-200 pt-200">
          <p className="typo-caption1 text-text-alternative">내 순위</p>
          <ul>
            <WaxRankingRow entry={ranking.me} mine />
          </ul>
        </div>
      )}
    </div>
  );
}

/** 전체 랭킹(한 판 최고 기록)과 그룹 랭킹(이번 주 합계). 열거나 탭을 바꿀 때마다 새로 조회 */
export function WaxRankingDialog({
  open,
  tab,
  groupId,
  canCreateAnotherGroup,
  onTabChange,
  onCreateGroup,
  returnFocusRef,
  onClose,
}: {
  open: boolean;
  tab: WaxRankingTab;
  groupId: string | null;
  canCreateAnotherGroup: boolean;
  onTabChange: (tab: WaxRankingTab) => void;
  /** 만들지 못하면 화면에 보여줄 이유 반환 */
  onCreateGroup: (name: string, isCancelled: () => boolean) => Promise<string | null>;
  /** 여는 버튼이 Dialog 밖에 있어 닫을 때 포커스를 직접 돌려보낼 곳 */
  returnFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        }}
        className="flex max-h-[calc(100dvh-32px)] w-[min(calc(100vw-32px),343px)] flex-col overflow-y-auto"
      >
        <DialogHeader title="왁뿌볼 랭킹" showClose onClose={onClose} />
        <Tabs
          value={tab}
          className="shrink-0"
          onValueChange={(value) => onTabChange(value as WaxRankingTab)}
        >
          <TabsList className="w-full">
            {TABS.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className="flex-1">
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {tab === 'GROUP' ? (
          <WaxGroupTab
            groupId={groupId}
            canCreateAnother={canCreateAnotherGroup}
            onCreateGroup={onCreateGroup}
          />
        ) : (
          <PeriodRanking period={tab} />
        )}
      </DialogContent>
    </Dialog>
  );
}
