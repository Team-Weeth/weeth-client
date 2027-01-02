'use client';

import { useEffect, useId, useState } from 'react';
import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import InfoIcon from '@/assets/icons/info_circle.svg';
import { WaxRankingRow } from '@/components/minigame/wax/WaxRankingRow';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { tooltipContentVariants } from '@/components/ui/Tooltip';
import { waxGroupApi } from '@/lib/apis/waxGroup';
import { trackWaxRankingView, trackWaxWeethClick } from '@/lib/analytics/waxEvents';
import { cn } from '@/lib/cn';
import { shareWaxGroup } from '@/lib/minigame/shareWaxGroup';
import { waxDeviceToken } from '@/lib/minigame/waxIdentity';
import type { WaxGroupRanking, WaxGroupsRankingEntry } from '@/types/wax';

/** 비로그인 방문자를 로그인·가입 뒤 동아리 생성 화면까지 이어 주는 경로 */
const CREATE_CLUB_URL =
  '/login?intent=create&utm_source=wax&utm_medium=minigame&utm_campaign=professor&utm_content=group';

/** 어느 그룹을 불러온 결과인지 함께 보관. 실패면 ranking이 null */
type Loaded = { groupId: string; ranking: WaxGroupRanking | null };

/** 그룹 간 랭킹 아래의 우리 그룹. 구성원 순위는 접어 두고 누르면 펼침 */
export function WaxGroupRankingPanel({
  groupId,
  mine,
  expanded,
  onToggle,
  onCreateAnother,
}: {
  groupId: string;
  /** 그룹 간 랭킹에서의 우리 그룹. 아직 오르지 못했으면 null */
  mine: WaxGroupsRankingEntry | null;
  expanded: boolean;
  onToggle: () => void;
  onCreateAnother?: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const membersId = useId();

  useEffect(() => {
    let cancelled = false;
    waxGroupApi
      .getRanking(groupId, waxDeviceToken())
      .then((response) => !cancelled && setLoaded({ groupId, ranking: response.data.data }))
      .catch(() => !cancelled && setLoaded({ groupId, ranking: null }));
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  const current = loaded?.groupId === groupId ? loaded : null;
  if (!current) {
    return <p className="typo-body2 text-text-alternative py-400 text-center">불러오는 중…</p>;
  }
  const { ranking } = current;
  if (!ranking) {
    return (
      <p className="typo-body2 text-state-error py-400 text-center">
        우리 팀 순위를 불러오지 못했어요.
      </p>
    );
  }

  const { group, me, rankings, totalBrokenWaxes } = ranking;
  const meInTop = me && rankings.some((entry) => entry.rank === me.rank);

  return (
    <div className="flex flex-col gap-300">
      <div className="flex items-center justify-center">
        {/* 아이콘 버튼과 같은 너비를 왼쪽에도 두어 이름을 가운데로 정렬 */}
        <p className="typo-sub3 text-text-strong min-w-0 pl-[32px] text-center break-keep">
          {group.name}
        </p>
        {/* Radix Tooltip은 터치로 열리지 않아 Popover에 툴팁 모양만 적용 */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="팀 랭킹 안내"
              className="grid size-[32px] shrink-0 cursor-pointer place-items-center rounded-sm"
            >
              <Icon src={InfoIcon} size={18} className="text-icon-alternative" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="center"
            sideOffset={4}
            collisionPadding={16}
            aria-label="팀 랭킹 안내"
            className={tooltipContentVariants({ variant: 'dark-sm' })}
          >
            {mine
              ? `이번 주 ${mine.rank}위 · ${mine.memberCount}명 참여`
              : '2명 이상이 왁스를 깨면 팀 랭킹에 올라가요.'}
          </PopoverContent>
        </Popover>
      </div>
      {totalBrokenWaxes > 0 && (
        <p className="typo-caption1 text-text-alternative -mt-200 text-center">
          지금까지 모두 {totalBrokenWaxes.toLocaleString()}개 깼어요
        </p>
      )}
      <div className="flex flex-col gap-200">
        <Button
          size="lg"
          className="w-full"
          onClick={() => void shareWaxGroup(groupId, group.name)}
        >
          팀 링크 공유하기
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="w-full gap-100"
          aria-expanded={expanded}
          aria-controls={membersId}
          onClick={() => {
            if (!expanded) trackWaxRankingView({ view: 'members', trigger: 'tab' });
            onToggle();
          }}
        >
          개인 순위 {expanded ? '접기' : '보기'}
          <Icon
            src={ArrowDownIcon}
            size={16}
            className={cn('transition-transform', expanded && 'rotate-180')}
          />
        </Button>
      </div>
      <div id={membersId} hidden={!expanded}>
        {rankings.length === 0 ? (
          <p className="typo-body2 text-text-alternative py-200 text-center break-keep">
            아직 기록이 없어요. 첫 왁스를 깨보세요!
          </p>
        ) : (
          <ol className="flex flex-col gap-200" aria-label="우리 팀 개인 순위">
            {rankings.map((entry) => (
              <WaxRankingRow key={entry.rank} entry={entry} mine={entry.rank === me?.rank} />
            ))}
          </ol>
        )}
        {me && !meInTop && (
          <div className="flex flex-col gap-200 pt-300">
            <p className="typo-caption1 text-text-alternative">내 순위</p>
            <ul>
              <WaxRankingRow entry={me} mine />
            </ul>
          </div>
        )}
      </div>
      <a
        href={CREATE_CLUB_URL}
        target="_blank"
        rel="noopener"
        className="typo-button2 text-brand-primary text-center underline-offset-2 hover:underline"
        onClick={() => trackWaxWeethClick({ placement: 'group' })}
      >
        Weeth에서 우리 모임 관리하기
      </a>
      {onCreateAnother && (
        <Button variant="tertiary" size="sm" onClick={onCreateAnother}>
          다른 팀 만들기
        </Button>
      )}
    </div>
  );
}
