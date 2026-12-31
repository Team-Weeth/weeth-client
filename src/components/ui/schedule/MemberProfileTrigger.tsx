'use client';

import { cn } from '@/lib/cn';
import type { AttendeeInfo } from '@/types/calendar';

interface MemberProfileTriggerProps {
  member: AttendeeInfo;
  /** 없거나 `member.clubMemberId`가 없으면 누를 수 없는 일반 영역으로 렌더 */
  onClick?: (member: AttendeeInfo) => void;
  className?: string;
  children: React.ReactNode;
}

/** 주최자·참석자의 프로필 사진과 이름 영역 */
function MemberProfileTrigger({ member, onClick, className, children }: MemberProfileTriggerProps) {
  if (!onClick || member.clubMemberId == null) {
    return <div className={cn('flex items-center', className)}>{children}</div>;
  }

  return (
    <button
      type="button"
      aria-label={`${member.name} 멤버 상세 보기`}
      onClick={(event) => {
        // Safari는 클릭한 버튼에 포커스를 주지 않아, 멤버 상세를 닫을 때 돌아올 수 있도록 직접 지정
        event.currentTarget.focus();
        onClick(member);
      }}
      className={cn(
        'relative flex cursor-pointer items-center rounded-sm transition-opacity hover:opacity-75',
        className,
      )}
    >
      {children}
    </button>
  );
}

export { MemberProfileTrigger, type MemberProfileTriggerProps };
