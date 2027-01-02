'use client';

import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { WAX_GROUP_NAME_MAX, waxGroupNameError } from '@/lib/minigame/waxGroup';

export function WaxGroupCreateForm({
  onCreate,
  onCancel,
}: {
  /** 만들지 못하면 이유 반환. 기다리는 사이 돌아가면 isCancelled가 true */
  onCreate: (name: string, isCancelled: () => boolean) => Promise<string | null>;
  /** 이미 그룹이 있을 때 그 그룹 랭킹으로 돌아가는 동작 */
  onCancel?: () => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);

  async function submit() {
    if (pending) return;
    const chosen = name.trim();
    const invalid = waxGroupNameError(chosen);
    if (invalid) {
      setError(invalid);
      input.current?.focus();
      return;
    }
    setPending(true);
    const failure = await onCreate(chosen, () => cancelled.current);
    setPending(false);
    setError(failure);
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-300"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="typo-sub3 text-text-strong text-center break-keep">
        친구들과 랭킹을 겨뤄보세요!
      </p>
      <div>
        <Input
          ref={input}
          aria-label="팀 이름"
          placeholder="예: 컴공 24"
          autoComplete="off"
          maxLength={WAX_GROUP_NAME_MAX}
          value={name}
          error={Boolean(error)}
          aria-describedby={errorId}
          className="bg-container-neutral-alternative text-text-strong h-[48px] px-400"
          onChange={(event) => {
            setName(event.target.value);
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
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? '만드는 중…' : '우리만의 랭킹 만들기'}
      </Button>
      {onCancel && (
        <Button
          variant="tertiary"
          size="sm"
          onClick={() => {
            cancelled.current = true;
            onCancel();
          }}
        >
          돌아가기
        </Button>
      )}
    </form>
  );
}
