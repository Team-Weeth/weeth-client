import type { StaticImageData } from 'next/image';
import RankCrown1Icon from '@/assets/icons/minigame/wax/rank_crown_1.svg';
import RankCrown2Icon from '@/assets/icons/minigame/wax/rank_crown_2.svg';
import RankCrown3Icon from '@/assets/icons/minigame/wax/rank_crown_3.svg';

const CROWNS: Record<number, StaticImageData> = {
  1: RankCrown1Icon,
  2: RankCrown2Icon,
  3: RankCrown3Icon,
};

export function hasWaxRankCrown(rank: number) {
  return rank in CROWNS;
}

/** 1~3위 왕관 그림. 1위는 `firstSize`, 2·3위는 `size` 크기 */
export function WaxRankCrown({
  rank,
  firstSize,
  size,
}: {
  rank: number;
  firstSize: number;
  size: number;
}) {
  const src = CROWNS[rank];
  if (!src) return null;
  const pixels = rank === 1 ? firstSize : size;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src.src}
      alt=""
      width={pixels}
      height={pixels}
      draggable={false}
      className="block shrink-0"
    />
  );
}
