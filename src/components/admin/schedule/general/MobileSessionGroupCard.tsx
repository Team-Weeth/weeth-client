'use client';

import Link from 'next/link';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/ui/Icon';
import { SessionStatusTag } from '@/components/admin/schedule/session/SessionStatusTag';
import EditIcon from '@/assets/icons/edit.svg';
import ToggleOpenIcon from '@/assets/icons/admin/ic_admin_toggle_open.svg';
import SmArrowRightIcon from '@/assets/icons/admin/ic_admin_sm_arrow_right.svg';
import SubdirectoryArrowRightIcon from '@/assets/icons/admin/ic_subdirectory_arrow_right.svg';
import { useClubId } from '@/stores';
import { useCurrentMinute } from '@/hooks/useCurrentMinute';
import { buildAdminAttendancePath } from '@/utils/admin/attendancePath';
import {
  canManageAttendance,
  deriveSessionGroupStatus,
  deriveSessionStatus,
} from '@/utils/admin/sessionUtils';
import {
  formatGroupDateRange,
  formatRecurrenceCycle,
  formatSessionDate,
  formatTimeRange,
  isRepeating,
} from '@/utils/admin/sessionScheduleListUtils';
import type { AdminSession, AdminSessionGroup, SessionStatus } from '@/types/admin/session';

function EditIconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="group flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm"
    >
      <Icon
        src={EditIcon}
        size={16}
        className="text-icon-alternative group-active:text-icon-strong"
      />
    </button>
  );
}

interface AttendanceLinkProps {
  sessionId?: number;
  status: SessionStatus;
  className?: string;
}

function AttendanceLink({ sessionId, status, className }: AttendanceLinkProps) {
  const clubId = useClubId();
  const isOpen = status === 'OPEN';
  return (
    <Link
      href={buildAdminAttendancePath(clubId, sessionId)}
      className={cn(
        'typo-button2 flex w-fit items-center gap-100 py-200',
        isOpen ? 'text-brand-primary' : 'text-text-alternative active:text-text-strong',
        className,
      )}
    >
      출석 관리
      <Icon
        src={SmArrowRightIcon}
        size={16}
        className={isOpen ? 'text-brand-primary' : 'text-text-alternative'}
      />
    </Link>
  );
}

function DefinitionItem({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="typo-caption2 text-text-alternative">{term}</dt>
      <dd className="typo-caption1 text-text-normal truncate pt-100">{children}</dd>
    </div>
  );
}

interface MobileSessionChildItemProps {
  session: AdminSession;
  onEdit?: (session: AdminSession) => void;
}

function MobileSessionChildItem({ session, onEdit }: MobileSessionChildItemProps) {
  const now = useCurrentMinute();
  const status = deriveSessionStatus(session.status, session.start, session.end, true, now);
  // 시안: 예정 회차는 아직 출석할 내용이 없어 출석 관리 진입점을 두지 않는다. (당일은 예외)
  const showAttendance = canManageAttendance(status, session.start, now);

  return (
    <li
      className={cn(
        'border-line flex gap-300 border-b pt-300',
        showAttendance ? 'pb-100' : 'pb-300',
      )}
    >
      <Icon src={SubdirectoryArrowRightIcon} size={16} className="text-text-alternative shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-200">
        <div className="flex items-center gap-200">
          <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
            <span className="typo-body1 text-text-strong truncate">{session.title}</span>
            <span className="typo-caption2 text-text-alternative">
              {formatSessionDate(session.start)} · {formatTimeRange(session.start, session.end)}
            </span>
          </div>
          <SessionStatusTag status={status} />
          <EditIconButton label={`${session.title} 수정`} onClick={() => onEdit?.(session)} />
        </div>
        {showAttendance && <AttendanceLink sessionId={session.id} status={status} />}
      </div>
    </li>
  );
}

interface MobileSessionGroupCardProps extends React.HTMLAttributes<HTMLElement> {
  group: AdminSessionGroup;
  expanded: boolean;
  onToggle: () => void;
  onEditGroup?: (group: AdminSessionGroup) => void;
  onEditSession?: (session: AdminSession) => void;
}

/** 일정 모아보기 모바일 세션 카드. 데스크톱 표(SessionGroupRow)와 상태 판정·포맷 유틸을 공유한다. */
function MobileSessionGroupCard({
  className,
  group,
  expanded,
  onToggle,
  onEditGroup,
  onEditSession,
  ...props
}: MobileSessionGroupCardProps) {
  const repeating = isRepeating(group);
  const firstSession = group.sessions[0];
  const now = useCurrentMinute();
  const status = deriveSessionGroupStatus(group, now);
  const canToggle = repeating && group.groupId !== null && group.sessions.length > 1;
  const showAttendance =
    !repeating && canManageAttendance(status, firstSession?.start ?? group.startDate, now);

  const recurrenceText = repeating
    ? [
        formatRecurrenceCycle(group),
        firstSession && formatTimeRange(firstSession.start, firstSession.end),
      ]
        .filter(Boolean)
        .join(' · ')
    : '단일';

  return (
    <article
      className={cn('border-line bg-container-neutral overflow-clip rounded-lg border', className)}
      {...props}
    >
      <div className={cn('flex flex-col px-400 pt-400', showAttendance ? 'pb-300' : 'pb-400')}>
        <div className="flex items-start justify-between gap-400">
          <div className="flex min-w-0 flex-col gap-[2px]">
            <div className="flex min-w-0 items-center gap-100">
              <h2 className="typo-sub3 text-text-strong truncate">{group.title}</h2>
              {repeating && (
                <span className="typo-caption1 bg-state-success/10 text-state-success inline-flex h-6 shrink-0 items-center rounded-full px-200">
                  반복
                </span>
              )}
            </div>
            <span className="typo-body1 text-text-alternative">
              {formatGroupDateRange(group.startDate, group.endDate)}
            </span>
          </div>
          <div className="flex shrink-0 items-start gap-300">
            <SessionStatusTag status={status} />
            <EditIconButton label={`${group.title} 수정`} onClick={() => onEditGroup?.(group)} />
          </div>
        </div>

        {/* margin 스케일에는 12px이 없어(mt-300 = 16px) 시안의 "Definition List:margin"처럼 padding으로 띄운다. */}
        <div className="pt-300">
          <dl className="bg-background grid grid-cols-2 gap-300 rounded-md p-300">
            <DefinitionItem term="반복 · 시간">{recurrenceText}</DefinitionItem>
            <DefinitionItem term="진행">
              {group.completedCount} / {group.totalCount}회
            </DefinitionItem>
          </dl>
        </div>

        {canToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="typo-body2 text-text-alternative flex w-fit cursor-pointer items-center pt-300"
          >
            {expanded ? '회차 접기' : '회차 펼치기'}
            <Icon
              src={ToggleOpenIcon}
              size={18}
              className={cn(
                'text-text-alternative transition-transform duration-200 motion-reduce:transition-none',
                expanded && 'rotate-180',
              )}
            />
          </button>
        )}

        {showAttendance && (
          <div className="flex justify-end pt-300">
            <AttendanceLink sessionId={firstSession?.id} status={status} />
          </div>
        )}
      </div>

      {/* PC 뷰(SessionScheduleList)와 같이 grid 행 높이로 펼치고 접는다. 접혀도 DOM에 남기고 inert로 뺀다. */}
      {canToggle && (
        <div
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-200 ease-in-out motion-reduce:transition-none',
            expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          )}
          {...(!expanded && { inert: true })}
        >
          <div className="min-h-0 overflow-hidden">
            <ul className="bg-background border-line border-t px-400">
              {group.sessions.map((session) => (
                <MobileSessionChildItem key={session.id} session={session} onEdit={onEditSession} />
              ))}
            </ul>
          </div>
        </div>
      )}
    </article>
  );
}

export { MobileSessionGroupCard, type MobileSessionGroupCardProps };
