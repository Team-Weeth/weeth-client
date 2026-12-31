import { hasWaxRankCrown, WaxRankCrown } from '@/components/minigame/wax/WaxRankCrown';
import { cn } from '@/lib/cn';
import type { WaxRankingEntry } from '@/types/wax';

export function WaxRankingRow({
  entry,
  mine = false,
  mineLabel = '나',
  detail,
}: {
  entry: WaxRankingEntry;
  mine?: boolean;
  mineLabel?: string;
  /** 이름 옆에 작게 붙는 설명(그룹 인원) */
  detail?: string;
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-300 rounded-[10px] px-400 py-300',
        mine ? 'bg-button-primary-subtle' : 'bg-background',
      )}
    >
      <span className="typo-button1 text-text-alternative grid h-[24px] w-[28px] shrink-0 place-items-center">
        {hasWaxRankCrown(entry.rank) ? (
          <>
            <WaxRankCrown rank={entry.rank} firstSize={28} size={24} />
            <span className="sr-only">{entry.rank}</span>
          </>
        ) : (
          entry.rank
        )}
      </span>
      <span className="typo-body2 text-text-strong min-w-0 flex-1 truncate">
        {entry.name}
        {detail && <span className="typo-caption2 text-text-alternative ml-200">{detail}</span>}
        {mine && <span className="typo-caption2 text-brand-primary ml-200">{mineLabel}</span>}
      </span>
      <span className="typo-button2 text-text-normal shrink-0">{entry.brokenWaxes}개</span>
    </li>
  );
}
