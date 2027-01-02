'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WaxGroupCreateForm } from '@/components/minigame/wax/WaxGroupCreateForm';
import { WaxGroupRankingPanel } from '@/components/minigame/wax/WaxGroupRankingPanel';
import { WaxRankingRow } from '@/components/minigame/wax/WaxRankingRow';
import { waxGroupApi } from '@/lib/apis/waxGroup';
import type { WaxGroupsRanking, WaxGroupsRankingEntry } from '@/types/wax';

/** 어느 그룹 기준으로 불러온 결과인지 함께 보관. 실패면 ranking이 null */
type Loaded = { groupId: string | null; ranking: WaxGroupsRanking | null };

function GroupRow({ entry, mine }: { entry: WaxGroupsRankingEntry; mine: boolean }) {
  return (
    <WaxRankingRow
      entry={entry}
      mine={mine}
      mineLabel="우리 팀"
      detail={`${entry.memberCount}명`}
    />
  );
}

/** 우리 그룹으로 스크롤했을 때 탭과의 간격(px). 위 구분선이 보이지 않는 크기 */
const PANEL_TOP_GAP = 12;

/** 그룹 간 이번 주 랭킹. 아래에는 우리 그룹을, 그룹이 없으면 만들기를 표시 */
export function WaxGroupTab({
  groupId,
  canCreateAnother,
  onCreateGroup,
}: {
  groupId: string | null;
  /** 한 판은 한 그룹에만 기록되므로 그룹이 있으면 입장 전에만 새로 만들기 허용 */
  canCreateAnother: boolean;
  onCreateGroup: (name: string, isCancelled: () => boolean) => Promise<string | null>;
}) {
  const [creating, setCreating] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  /** 개인 순위를 펼치기 직전의 영역 높이와 스크롤 위치. 접혀 있으면 null */
  const [folded, setFolded] = useState<{ height: number; top: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // 펼치면 모달을 키우는 대신 우리 그룹이 맨 위에 오도록 스크롤
  useLayoutEffect(() => {
    const area = scroller.current;
    if (!folded || !area || !panel.current) return;
    const offset = panel.current.getBoundingClientRect().top - area.getBoundingClientRect().top;
    area.scrollTop += offset - PANEL_TOP_GAP;
    return () => {
      area.scrollTop = folded.top;
    };
  }, [folded]);

  function toggleMembers() {
    const area = scroller.current;
    if (folded || !area) setFolded(null);
    else setFolded({ height: area.clientHeight, top: area.scrollTop });
  }

  useEffect(() => {
    let cancelled = false;
    waxGroupApi
      .getGroupsRanking(groupId)
      .then((response) => !cancelled && setLoaded({ groupId, ranking: response.data.data }))
      .catch(() => !cancelled && setLoaded({ groupId, ranking: null }));
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  const current = loaded?.groupId === groupId ? loaded : null;
  const ranking = current?.ranking ?? null;
  const mine = ranking?.mine ?? null;
  const mineInTop = mine && ranking?.rankings.some((entry) => entry.rank === mine.rank);

  return (
    <div
      ref={scroller}
      data-testid="wax-group-tab"
      style={{ height: folded?.height }}
      className="flex min-h-0 flex-col gap-400 overflow-y-auto pt-400 motion-safe:scroll-smooth"
    >
      <section className="flex shrink-0 flex-col gap-200">
        {/* 3위까지 다 보이고 4위는 윗부분만 걸려 더 있다는 것을 알 수 있는 높이 */}
        <div
          data-testid="wax-group-ranking-list"
          className="flex h-[188px] flex-col gap-200 overflow-y-auto"
        >
          {!current && (
            <p className="typo-body2 text-text-alternative py-400 text-center">불러오는 중…</p>
          )}
          {current && !ranking && (
            <p className="typo-body2 text-state-error py-400 text-center">
              팀 랭킹을 불러오지 못했어요.
            </p>
          )}
          {ranking?.rankings.length === 0 && (
            <p className="typo-body2 text-text-alternative py-400 text-center break-keep">
              아직 랭킹에 오른 팀이 없어요.
              <br />
              친구와 둘이서 깨면 바로 1위!
            </p>
          )}
          {ranking && ranking.rankings.length > 0 && (
            <ol className="flex flex-col gap-200" aria-label="팀 랭킹">
              {ranking.rankings.map((entry) => (
                <GroupRow key={entry.rank} entry={entry} mine={entry.rank === mine?.rank} />
              ))}
            </ol>
          )}
        </div>
        {mine && !mineInTop && (
          <ul aria-label="우리 팀의 팀 랭킹 순위">
            <GroupRow entry={mine} mine />
          </ul>
        )}
      </section>
      <hr className="bg-line h-px shrink-0 border-0" />
      {groupId && !creating ? (
        // 구성원이 적어도 맨 위까지 스크롤되도록 펼친 동안 보이는 영역만큼 높이 확보
        <div ref={panel} className="shrink-0" style={{ minHeight: folded?.height }}>
          <WaxGroupRankingPanel
            groupId={groupId}
            mine={mine}
            expanded={folded !== null}
            onToggle={toggleMembers}
            onCreateAnother={
              canCreateAnother
                ? () => {
                    setFolded(null);
                    setCreating(true);
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <WaxGroupCreateForm
          onCreate={async (name, isCancelled) => {
            const error = await onCreateGroup(name, isCancelled);
            if (!error && !isCancelled()) setCreating(false);
            return error;
          }}
          onCancel={groupId ? () => setCreating(false) : undefined}
        />
      )}
    </div>
  );
}
