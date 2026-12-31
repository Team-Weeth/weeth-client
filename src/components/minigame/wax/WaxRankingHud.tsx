'use client';

import { useEffect, useRef, useState } from 'react';
import { hasWaxRankCrown, WaxRankCrown } from '@/components/minigame/wax/WaxRankCrown';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/Icon';
import { trackWaxRankingView } from '@/lib/analytics/waxEvents';
import { waxRankingApi } from '@/lib/apis/waxRanking';
import { waxDeviceToken } from '@/lib/minigame/waxIdentity';
import { cn } from '@/lib/cn';
import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import DeleteIcon from '@/assets/icons/delete.svg';
import MedalIcon from '@/assets/icons/minigame/wax/icon_medal.svg';
import type { StaticImageData } from 'next/image';
import type { WaxRanking, WaxRankingEntry } from '@/types/wax';

/** 모달이 열려 있는 동안 다른 사람의 기록은 이 간격으로 새로 받는다. */
const REFRESH_MS = 30_000;
/** 내가 깬 직후에는 서버가 기록을 쓸 틈을 두고 다시 받는다. */
const AFTER_BREAK_MS = 800;
const TOP = 3;

function Img({ src, size, className }: { src: StaticImageData; size: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src.src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={cn('block shrink-0', className)}
    />
  );
}

function Row({ entry }: { entry: WaxRankingEntry }) {
  const first = entry.rank === 1;
  return (
    <li
      className={cn(
        'flex min-h-[64px] items-center gap-[10px] rounded-[14px] py-300 pr-[14px] pl-300',
        first ? 'bg-state-caution/12 ring-state-caution ring-1 ring-inset' : 'bg-background',
      )}
    >
      <span className="grid size-[35px] shrink-0 place-items-center">
        {hasWaxRankCrown(entry.rank) ? (
          <WaxRankCrown rank={entry.rank} firstSize={34} size={26} />
        ) : (
          <span className="typo-button2 text-text-alternative">{entry.rank}</span>
        )}
      </span>
      <span className="text-text-normal min-w-0 text-[14px] leading-[18px] font-semibold [overflow-wrap:anywhere]">
        {entry.name}
      </span>
      <span
        className={cn(
          'ml-auto shrink-0 font-semibold whitespace-nowrap tabular-nums',
          first
            ? 'text-state-caution text-[18px] leading-[22px]'
            : 'text-text-alternative text-[16px] leading-[20px]',
        )}
      >
        {entry.brokenWaxes}개
      </span>
    </li>
  );
}

/**
 * 게임 중 왼쪽 위 교실 배지 아래 랭킹 배지. 아래 화살표를 누르면 오늘 랭킹 모달을 연다.
 * 랭킹은 모달이 열려 있는 동안만 불러온다(열 때, 30초마다, 내가 깰 때마다).
 */
export function WaxRankingHud({
  brokenNow,
  className,
  hasGroup = false,
  onGroupRanking,
}: {
  brokenNow: number;
  className?: string;
  /** 내 그룹이 있으면 버튼 문구를 우리 그룹으로 표시 */
  hasGroup?: boolean;
  /** 닫을 때 포커스를 돌려받을 배지 버튼을 함께 전달 */
  onGroupRanking: (trigger: HTMLElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [ranking, setRanking] = useState<WaxRanking | null>(null);
  const [failed, setFailed] = useState(false);

  /** 마지막으로 반영한 깬 개수. 모달이 열려 있는 동안 늘어났을 때만 다시 받기 위해 둔다. */
  const seenBroken = useRef(brokenNow);
  /** 열기 버튼은 Dialog 밖(DialogTrigger 아님)이라 Radix가 닫을 때 돌아갈 곳을 모른다. 직접 돌려보낸다. */
  const trigger = useRef<HTMLButtonElement>(null);

  function fetchRanking(isCancelled: () => boolean) {
    return (
      waxRankingApi
        .get('DAILY', waxDeviceToken())
        .then((response) => {
          if (isCancelled()) return;
          setRanking(response.data.data);
          setFailed(false);
        })
        // 이미 받은 값이 있으면 그대로 둔다.
        .catch(() => !isCancelled() && setFailed(true))
    );
  }

  // 열 때 바로 받고, 열려 있는 동안 30초마다 다시 받는다.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void fetchRanking(() => cancelled);
    const timer = setInterval(() => void fetchRanking(() => cancelled), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open]);

  // 열려 있는 동안 내가 깼을 때만 서버가 기록할 틈을 두고 다시 받는다.
  useEffect(() => {
    if (!open || brokenNow === seenBroken.current) {
      seenBroken.current = brokenNow;
      return;
    }
    seenBroken.current = brokenNow;
    let cancelled = false;
    const timer = setTimeout(() => void fetchRanking(() => cancelled), AFTER_BREAK_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, brokenNow]);

  const top = ranking?.rankings.slice(0, TOP) ?? [];

  return (
    <>
      <div
        className={cn(
          'bg-container-neutral pointer-events-auto flex h-[40px] w-[78px] items-center justify-between rounded-[10px] pl-200',
          className,
        )}
      >
        <Img src={MedalIcon} size={24} />
        <button
          ref={trigger}
          type="button"
          aria-label="오늘 랭킹 열기"
          aria-haspopup="dialog"
          className="grid h-[40px] w-[32px] cursor-pointer place-items-center rounded-sm"
          onClick={() => {
            // 1인칭 시점에서는 포인터가 잠겨 있으니 모달을 누를 수 있게 풀어 준다.
            if (document.pointerLockElement) document.exitPointerLock();
            setOpen(true);
            trackWaxRankingView({ view: 'daily', trigger: 'hud' });
          }}
        >
          <Img src={ArrowDownIcon} size={24} />
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          overlayClassName="bg-black/70"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
          className="block max-h-[calc(100dvh-32px)] w-[min(340px,calc(100%-32px))] max-w-none overflow-y-auto rounded-[24px] border-0 px-500 pt-450 pb-500"
        >
          <div className="mb-300 flex h-[40px] items-center justify-between">
            <DialogTitle className="text-text-strong text-[22px] leading-[28px] font-semibold">
              오늘 랭킹
            </DialogTitle>
            <button
              type="button"
              aria-label="닫기"
              className="grid size-[40px] cursor-pointer place-items-center"
              onClick={() => setOpen(false)}
            >
              <Icon src={DeleteIcon} size={24} className="text-icon-normal" />
            </button>
          </div>

          {!ranking ? (
            <p
              className={cn(
                'typo-body2 py-600 text-center',
                failed ? 'text-state-error' : 'text-text-alternative',
              )}
            >
              {failed ? '랭킹을 불러오지 못했어요.' : '불러오는 중…'}
            </p>
          ) : top.length === 0 ? (
            <p className="typo-body2 text-text-alternative py-600 text-center break-keep">
              아직 기록이 없어요.
              <br />첫 기록의 주인공이 되어보세요!
            </p>
          ) : (
            <ol aria-label="오늘 랭킹 상위 3명" className="grid gap-200">
              {top.map((entry) => (
                <Row key={entry.rank} entry={entry} />
              ))}
            </ol>
          )}

          <hr className="bg-line my-[14px] h-px border-0" />

          <p className="bg-container-primary flex h-[66px] items-center justify-between gap-300 rounded-[14px] px-400 text-[#ffffff]">
            {/* 다크 모드에서도 민트 배경 위 글자는 흰색으로 고정한다(text-inverse는 다크에서 검정이 된다). */}
            <span className="text-[16px] leading-[20px] font-semibold">내가 몰래 깬 왁뿌볼</span>
            <span className="text-[28px] leading-[36px] font-bold whitespace-nowrap tabular-nums">
              {brokenNow} <small className="text-[14px] leading-[22px] font-[470]">개</small>
            </span>
          </p>
          <Button
            variant="primarySoft"
            size="lg"
            className="mt-300 w-full"
            onClick={() => {
              setOpen(false);
              onGroupRanking(trigger.current);
            }}
          >
            {hasGroup ? '우리 팀 랭킹 보기' : '친구들과 팀 랭킹 겨루기'}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
