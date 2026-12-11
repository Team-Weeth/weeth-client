'use client';

import { useId, useRef, useState } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import DeleteIcon from '@/assets/icons/delete.svg';
import DiceIcon from '@/assets/icons/minigame/wax/dice.svg';
import { DepthButton } from '@/components/minigame/wax/WaxHud';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { useVisibleViewportCenter } from '@/hooks/useVisibleViewportCenter';
import { cn } from '@/lib/cn';
import { randomWaxNickname, savedWaxNickname, waxNicknameError } from '@/lib/minigame/waxIdentity';

/**
 * 입장 전 닉네임 결정 모달. 비워 두고 출석하면 서버가 추천한 랜덤 닉네임으로 들어간다.
 * '랜덤 닉네임 받기'는 먼저 서버 추천 이름을, 그다음부터는 랜덤 닉네임 목록에서 골라 채운다.
 * 직접 입력은 서버와 같은 규칙(2~8자 한글·영문·숫자)으로 먼저 거르고, 서버가 거절하면 그 문구를 보여준다.
 */
export function WaxNicknameDialog({
  open,
  suggestion,
  serverError,
  onEnter,
  onCancel,
}: {
  open: boolean;
  suggestion: string | null;
  serverError?: string;
  onEnter: (name: string) => void;
  onCancel: () => void;
}) {
  // 지난번에 직접 입력한 이름을 미리 채운다.
  const [value, setValue] = useState(() => savedWaxNickname() ?? '');
  /** '랜덤 닉네임 받기'로 채운 이름. 띄어쓰기가 있어 직접 입력 규칙 검사를 건너뛴다. */
  const [generated, setGenerated] = useState<string | null>(null);
  const [offeredSuggestion, setOfferedSuggestion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  // 모바일 키보드가 올라오면 남은 영역 가운데로 옮긴다. 여백 32px은 시안의 좌우 16px 여백과 같다.
  const viewportStyle = useVisibleViewportCenter(32);

  // 서버가 거절한 이름은 입력칸에서 지우고 거절 문구를 보여준다. 입장할 때마다 부모가 문구를 비우므로
  // 같은 문구로 다시 거절돼도 다시 지운다. effect 대신 렌더 중에 이전 값과 비교한다.
  const [seenServerError, setSeenServerError] = useState(serverError);
  if (serverError !== seenServerError) {
    setSeenServerError(serverError);
    if (serverError) {
      setValue('');
      setGenerated(null);
      setError(serverError);
    }
  }

  function fillRandom() {
    const next =
      !offeredSuggestion && suggestion && suggestion !== value
        ? suggestion
        : randomWaxNickname(value);
    setOfferedSuggestion(true);
    setValue(next);
    setGenerated(next);
    setError(null);
  }

  function submit() {
    // 모바일 키보드의 추천 단어는 끝에 공백을 붙인다. 앞뒤 공백은 지우고 검사·입장한다.
    const name = value.trim();
    if (!name) {
      onEnter(suggestion ?? randomWaxNickname(''));
      return;
    }
    if (name === generated) {
      onEnter(name);
      return;
    }
    const invalid = waxNicknameError(name);
    if (invalid) {
      setError(invalid);
      input.current?.focus();
      return;
    }
    onEnter(name);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        showCloseButton={false}
        // 시안의 글자 크기는 어드민 타이포 스케일(Body1 14px 등)이다.
        data-admin
        overlayClassName="bg-black/70"
        style={viewportStyle}
        className="border-container-primary max-h-[calc(100dvh-32px)] w-[min(340px,calc(100%-32px))] max-w-none gap-0 overflow-y-auto rounded-[20px] px-500 pt-450 pb-500 shadow-none sm:max-w-none"
      >
        <form
          noValidate
          className="flex flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <header className="box-content flex h-[40px] items-center justify-between pb-300">
            {/* ui/DialogTitle의 기본 글자 크기와 섞이지 않게 Radix Title을 바로 쓴다. */}
            <DialogPrimitive.Title className="typo-h3 text-text-strong">
              닉네임 정하기
            </DialogPrimitive.Title>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="닫기"
                className="grid size-[40px] place-items-center rounded-sm"
              >
                <Icon src={DeleteIcon} size={24} className="text-icon-normal" />
              </button>
            </DialogClose>
          </header>
          <Input
            ref={input}
            aria-label="닉네임"
            placeholder="비워두면 랜덤 닉네임으로 입장해요"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            error={Boolean(error)}
            aria-describedby={errorId}
            // 시안은 포커스 테두리 없이 오류일 때만 빨간 테두리를 그린다.
            className={cn(
              'typo-body1 bg-container-neutral-alternative text-text-strong h-[48px] px-400',
              !error && 'focus:border-transparent',
            )}
            onChange={(event) => {
              setValue(event.target.value);
              setGenerated(null);
              setError(null);
            }}
          />
          <p
            id={errorId}
            role="alert"
            hidden={!error}
            className="typo-caption2 text-state-error mt-100"
          >
            {error}
          </p>
          {/*
            누르기 쉽게 40px 높이를 두되, 글자 줄(18px) 아래 남는 11px은 레이아웃에서 빼서
            글자와 출석하기 버튼 사이가 시안대로 24px이 되게 한다.
          */}
          <button
            type="button"
            className="typo-sub3 text-text-normal -mb-[11px] flex h-[40px] cursor-pointer items-center gap-100 self-start px-100"
            onClick={fillRandom}
          >
            <Icon src={DiceIcon} size={20} className="text-text-normal" />
            랜덤 닉네임 받기
          </button>
          <DepthButton
            tone="primary"
            label="출석하기"
            // margin 토큰은 spacing과 단계가 달라 mt-400이 24px이다.
            className="mt-400 w-full cursor-pointer"
            // requestSubmit은 Safari 16 미만에 없어 제출 함수를 바로 부른다(엔터는 form onSubmit).
            onClick={submit}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}
