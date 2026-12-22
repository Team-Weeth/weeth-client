'use client';

import { CalendarPicker } from '@/components/ui/CalendarPicker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Icon } from '@/components/ui/Icon';
import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import { ScheduleDateRangeFields } from '@/components/admin/schedule/general/ScheduleDateRangeFields';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import { ScheduleTextField } from '@/components/admin/schedule/general/ScheduleTextField';
import { ScheduleTextareaField } from '@/components/admin/schedule/general/ScheduleTextareaField';
import {
  SESSION_RECURRENCE_LABEL,
  SESSION_RECURRENCE_OPTIONS,
} from '@/constants/admin/session.constants';
import { getMonthlyRecurrenceNotice } from '@/utils/admin/scheduleFormUtils';
import { addYearsToDateInput } from '@/utils/shared/date';
import { cn } from '@/lib/cn';
import { tourTarget } from '@/tours/target';
import { ADMIN_SESSION_RECURRENCE_TARGETS } from '@/tours/definitions/admin-session-recurrence';
import type { Cardinal } from '@/types/admin/cardinal';
import type { ScheduleFormState, SessionFormState } from './types';

interface SessionScheduleFormProps {
  form: ScheduleFormState;
  onFormChange: (patch: Partial<ScheduleFormState>) => void;
  session: SessionFormState;
  onSessionChange: (patch: Partial<SessionFormState>) => void;
  isRecurrenceEndValid: boolean;
  cardinals: Cardinal[];
  selectedCardinal: Cardinal | null | undefined;
  className?: string;
  /** page: 모바일 생성 페이지 간격. 기본값은 PC 모달 */
  variant?: 'default' | 'page';
}

function SessionScheduleForm({
  form,
  onFormChange,
  session,
  onSessionChange,
  isRecurrenceEndValid,
  cardinals,
  selectedCardinal,
  className,
  variant = 'default',
}: SessionScheduleFormProps) {
  const sortedCardinals = [...cardinals].sort((a, b) => b.cardinalNumber - a.cardinalNumber);
  const hasRecurrence = session.recurrenceType !== 'NONE';
  const monthlyNotice =
    session.recurrenceType === 'MONTHLY' ? getMonthlyRecurrenceNotice(form.startDate) : null;
  // 반복 종료는 일정 종료 일자 이후, 시작 일자 기준 1년 이내에서 선택 가능
  const recurrenceMinDate = form.endDate;
  const recurrenceMaxDate = addYearsToDateInput(form.startDate, 1);

  return (
    <div className={cn('flex flex-col gap-400 py-400', className)}>
      {/* 세션 제목 */}
      <ScheduleTextField
        label="세션 제목"
        value={form.title}
        onChange={(v) => onFormChange({ title: v })}
        placeholder={variant === 'page' ? '예 : 7기 정기 모임' : 'ex) 7기 정기 모임'}
        maxLength={30}
        variant={variant}
      />

      {/* 기수 */}
      <ScheduleFormField label="기수">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="bg-container-neutral flex w-30 cursor-pointer items-center gap-100 rounded-sm py-200 pr-200 pl-300"
            >
              <span className="typo-button2 text-text-normal flex-1 text-left">
                {selectedCardinal ? `${selectedCardinal.cardinalNumber}기` : '선택'}
              </span>
              <Icon src={ArrowDownIcon} size={20} className="text-icon-normal" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className={cn(
              'min-w-30',
              sortedCardinals.length > 5 &&
                'max-h-[min(var(--radix-dropdown-menu-content-available-height),270px)]',
            )}
          >
            {cardinals.length === 0 ? (
              <DropdownMenuItem disabled>기수 없음</DropdownMenuItem>
            ) : (
              sortedCardinals.map((c) => (
                <DropdownMenuItem
                  key={c.id}
                  onSelect={() => onSessionChange({ selectedCardinalId: c.id })}
                >
                  {c.cardinalNumber}기
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </ScheduleFormField>

      {/* 시작 / 종료 일자 */}
      <ScheduleDateRangeFields form={form} onFormChange={onFormChange} variant={variant} />

      {/* 반복 설정 */}
      <ScheduleFormField
        label="반복 설정"
        {...tourTarget(ADMIN_SESSION_RECURRENCE_TARGETS.recurrence)}
      >
        <div className="flex flex-col gap-200">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="bg-container-neutral flex w-30 cursor-pointer items-center gap-100 rounded-sm py-200 pr-200 pl-300"
              >
                <span className="typo-button2 text-text-normal flex-1 text-left">
                  {SESSION_RECURRENCE_LABEL[session.recurrenceType]}
                </span>
                <Icon src={ArrowDownIcon} size={20} className="text-icon-normal" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-30">
              {SESSION_RECURRENCE_OPTIONS.map((type) => (
                <DropdownMenuItem
                  key={type}
                  onSelect={() => onSessionChange({ recurrenceType: type })}
                >
                  {SESSION_RECURRENCE_LABEL[type]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {monthlyNotice && <p className="typo-caption2 text-text-alternative">{monthlyNotice}</p>}
        </div>
      </ScheduleFormField>

      {/* 반복 종료 */}
      {hasRecurrence && (
        <ScheduleFormField label="반복 종료">
          <div className="flex flex-col gap-200">
            <CalendarPicker
              value={session.recurrenceEndDate}
              onChange={(v) => onSessionChange({ recurrenceEndDate: v })}
              minDate={recurrenceMinDate}
              maxDate={recurrenceMaxDate}
            />
            {!isRecurrenceEndValid && (
              <p className="typo-caption2 text-state-error">
                반복 종료 일자는 종료 일자 이후여야 합니다.
              </p>
            )}
          </div>
        </ScheduleFormField>
      )}

      {/* 모임 장소 */}
      <ScheduleTextField
        label="모임 장소 (선택)"
        value={form.location}
        onChange={(v) => onFormChange({ location: v })}
        placeholder="장소를 입력해 주세요"
        maxLength={30}
        variant={variant}
      />

      {/* 일정 설명 */}
      <ScheduleTextareaField
        label="일정 설명 (선택)"
        value={form.content}
        onChange={(v) => onFormChange({ content: v })}
        placeholder="일정에 대한 설명을 입력해 주세요"
        maxLength={500}
        variant={variant}
      />
    </div>
  );
}

export { SessionScheduleForm, type SessionScheduleFormProps };
