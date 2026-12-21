'use client';

import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import AdminCloseIcon from '@/assets/icons/admin/ic_admin_close.svg';
import SearchIcon from '@/assets/icons/search.svg';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

interface ReleaseNoteSearchProps {
  className?: string;
}

/** GET 폼이라 제출하면 `/release-notes?q=` 로 이동해 서버에서 검색한다 */
function ReleaseNoteSearch({ className }: ReleaseNoteSearchProps) {
  const keyword = useSearchParams().get('q') ?? '';

  // 검색어(URL)가 바뀌면 입력값을 새 검색어로 맞춘다
  return <ReleaseNoteSearchForm key={keyword} className={className} keyword={keyword} />;
}

interface ReleaseNoteSearchFormProps extends ReleaseNoteSearchProps {
  keyword: string;
}

function ReleaseNoteSearchForm({ className, keyword }: ReleaseNoteSearchFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(keyword);

  const handleClear = () => {
    setValue('');
    inputRef.current?.focus();
    // 검색 결과를 보고 있었다면 전체 목록으로 돌아간다
    if (keyword) router.push('/release-notes');
  };

  return (
    <form
      action="/release-notes"
      role="search"
      className={cn(
        'border-line bg-container-neutral-alternative flex h-[34px] w-full items-center rounded-[10px] border px-[11px] py-200 transition-colors focus-within:border-neutral-800',
        className,
      )}
    >
      <Icon src={SearchIcon} size={16} className="text-icon-alternative shrink-0" />
      <input
        ref={inputRef}
        name="q"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        enterKeyHint="search"
        placeholder="업데이트 제목, 내용"
        aria-label="업데이트 검색"
        className="typo-body2 text-text-normal placeholder:text-text-disabled min-w-0 flex-1 bg-transparent py-[2px] pl-200 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          aria-label="검색어 지우기"
          className="text-icon-alternative hover:text-icon-strong flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors"
          onClick={handleClear}
        >
          <Icon src={AdminCloseIcon} size={14} />
        </button>
      )}
    </form>
  );
}

export { ReleaseNoteSearch, type ReleaseNoteSearchProps };
