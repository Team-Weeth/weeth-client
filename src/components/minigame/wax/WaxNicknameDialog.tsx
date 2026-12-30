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
import { WAX_GROUP_NAME_MAX, waxGroupNameError } from '@/lib/minigame/waxGroup';
import { randomWaxNickname, savedWaxNickname, waxNicknameError } from '@/lib/minigame/waxIdentity';

/**
 * 입장 전 닉네임 결정 모달. 그룹이 없으면 혼자 시작할지 그룹을 만들고 시작할지 함께 고른다. 비워 두고 시작하면 서버가 추천한 랜덤 닉네임으로 들어간다.
 * '랜덤 닉네임 받기'는 먼저 서버 추천 이름을, 그다음부터는 랜덤 닉네임 목록에서 골라 채운다.
 * 직접 입력은 서버와 같은 규칙(2~8자 한글·영문·숫자)으로 먼저 거르고, 서버가 거절하면 그 문구를 보여준다.
 */
export function WaxNicknameDialog({
  open,
  suggestion,
  serverError,
  group,
  onEnter,
  onCreateGroup,
  onCancel,
}: {
  open: boolean;
  suggestion: string | null;
  serverError?: string;
  /** 링크로 왔거나 지난번에 쓰던 그룹. 있으면 그룹 만들기 대신 함께 기록된다고 안내 */
  group: { name: string | null } | null;
  onEnter: (name: string) => void;
  /** 그룹을 만들고 입장. 실패하면 보여줄 문구 반환 */
  onCreateGroup: (name: string, groupName: string) => Promise<string | null>;
  onCancel: () => void;
}) {
  // 지난번에 직접 입력한 이름을 미리 채운다.
  const [value, setValue] = useState(() => savedWaxNickname() ?? '');
  /** '랜덤 닉네임 받기'로 채운 이름. 띄어쓰기가 있어 직접 입력 규칙 검사를 건너뛴다. */
  const [generated, setGenerated] = useState<string | null>(null);
  const [offeredSuggestion, setOfferedSuggestion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupError, setGroupError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const groupInput = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const groupErrorId = useId();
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

  /** 입장할 이름. 규칙에 맞지 않으면 문구를 띄우고 null */
  function resolveName() {
    // 모바일 키보드의 추천 단어는 끝에 공백을 붙인다. 앞뒤 공백은 지우고 검사·입장한다.
    const name = value.trim();
    if (!name) return suggestion ?? randomWaxNickname('');
    const invalid = name === generated ? null : waxNicknameError(name);
    if (!invalid) return name;
    setError(invalid);
    input.current?.focus();
    return null;
  }

  function start() {
    if (creating) return;
    const name = resolveName();
    if (name) onEnter(name);
  }

  async function startWithGroup() {
    if (creating) return;
    const name = resolveName();
    if (!name) return;
    const chosen = groupName.trim();
    const invalid = waxGroupNameError(chosen);
    if (invalid) {
      setGroupError(invalid);
      groupInput.current?.focus();
      return;
    }
    setCreating(true);
    setGroupError(await onCreateGroup(name, chosen));
    setCreating(false);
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
            // 그룹명을 적고 엔터를 누르면 그룹을 만들려는 것으로 처리
            if (!group && groupName.trim()) void startWithGroup();
            else start();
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
            글자와 다음 줄 사이가 시안대로 24px이 되게 한다.
          */}
          <button
            type="button"
            className="typo-sub3 text-text-normal -mb-[11px] flex h-[40px] cursor-pointer items-center gap-100 self-start px-100"
            onClick={fillRandom}
          >
            <Icon src={DiceIcon} size={20} className="text-text-normal" />
            랜덤 닉네임 받기
          </button>
          {group ? (
            <p className="typo-body2 bg-button-primary-subtle text-text-normal mt-400 rounded-[10px] px-400 py-300 text-center break-keep">
              <strong className="text-brand-primary">{group.name ?? '우리 팀'}</strong> 랭킹에 함께
              기록돼요
            </p>
          ) : (
            <section className="border-line mt-400 flex flex-col border-t pt-400">
              <h3 className="typo-sub3 text-text-strong pb-200">친구들과 함께하고 싶다면?</h3>
              <Input
                ref={groupInput}
                aria-label="팀 이름"
                placeholder="예: 컴공 24"
                autoComplete="off"
                maxLength={WAX_GROUP_NAME_MAX}
                value={groupName}
                error={Boolean(groupError)}
                aria-describedby={groupErrorId}
                className={cn(
                  'typo-body1 bg-container-neutral-alternative text-text-strong h-[48px] px-400',
                  !groupError && 'focus:border-transparent',
                )}
                onChange={(event) => {
                  setGroupName(event.target.value);
                  setGroupError(null);
                }}
              />
              <p
                id={groupErrorId}
                role="alert"
                hidden={!groupError}
                className="typo-caption2 text-state-error mt-100 break-keep"
              >
                {groupError}
              </p>
            </section>
          )}
          {/* 입력칸이 둘이면 제출 버튼이 있어야 엔터가 동작. 화면의 버튼은 각각 다른 동작이라 숨겨서 따로 둠 */}
          <button type="submit" hidden />
          {/* requestSubmit은 Safari 16 미만에 없어 제출 함수를 바로 부른다(엔터는 form onSubmit). */}
          <DepthButton
            tone="primary"
            label={group ? '팀으로 시작하기' : '혼자 시작하기'}
            // margin 토큰은 spacing과 단계가 달라 mt-400이 24px이다.
            className="mt-400 w-full cursor-pointer"
            onClick={start}
          />
          {!group && (
            <DepthButton
              tone="neutralStrong"
              label={creating ? '팀 만드는 중…' : '팀 만들고 시작하기'}
              className="mt-200 w-full cursor-pointer"
              onClick={() => void startWithGroup()}
            />
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
