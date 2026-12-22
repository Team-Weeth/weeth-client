'use client';

import { cn } from '@/lib/cn';
import { CalendarPicker } from '@/components/ui/CalendarPicker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Icon } from '@/components/ui/Icon';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import {
  SESSION_RECURRENCE_LABEL,
  SESSION_RECURRENCE_OPTIONS,
} from '@/constants/admin/session.constants';
import { useCardinals } from '@/hooks/queries/useCardinalsQuery';
import { addYearsToDateInput } from '@/utils/shared/date';
import type { ScheduleFormState } from '@/components/admin/schedule/modal/types';
import type { SessionOptionsState } from '@/hooks/admin/useEditSessionForm';
import type { SessionRecurrenceType } from '@/types/admin/session';

interface SelectDropdownFieldProps {
  label: string;
  value: string;
  options: { key: string; label: string; disabled?: boolean; onSelect: () => void }[];
}

/** 시안의 드롭다운 모양 선택 필드 (기수·반복 설정) */
function SelectDropdownField({ label, value, options }: SelectDropdownFieldProps) {
  return (
    <ScheduleFormField label={label}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="bg-container-neutral flex w-30 cursor-pointer items-center gap-100 rounded-sm py-200 pr-200 pl-300"
          >
            <span className="typo-button2 text-text-normal flex-1 text-left">{value}</span>
            <Icon src={ArrowDownIcon} size={20} className="text-icon-normal" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className={cn(
            'min-w-30',
            options.length > 5 &&
              'max-h-[min(var(--radix-dropdown-menu-content-available-height),270px)]',
          )}
        >
          {options.map((option) => (
            <DropdownMenuItem
              key={option.key}
              disabled={option.disabled}
              onSelect={option.onSelect}
            >
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </ScheduleFormField>
  );
}

interface SessionCardinalFieldProps {
  value: number;
  onChange: (cardinal: number) => void;
}

/** 세션 수정의 기수 선택 (PC 모달·모바일 페이지 공용) */
function SessionCardinalField({ value, onChange }: SessionCardinalFieldProps) {
  const { data: cardinals = [] } = useCardinals();

  return (
    <SelectDropdownField
      label="기수"
      value={`${value}기`}
      options={[...cardinals]
        .sort((a, b) => b.cardinalNumber - a.cardinalNumber)
        .map((c) => ({
          key: String(c.id),
          label: `${c.cardinalNumber}기`,
          onSelect: () => onChange(c.cardinalNumber),
        }))}
    />
  );
}

interface SessionRecurrenceFieldsProps {
  form: ScheduleFormState;
  options: SessionOptionsState;
  onChange: (patch: Partial<SessionOptionsState>) => void;
  /** 저장된 반복 주기. 주기 변경이 막힌 경우 이 값만 선택 가능 */
  currentRecurrenceType: SessionRecurrenceType;
  /** 이전 회차가 있는 반복 정기모임은 첫 회차에서만 주기 변경 가능 (서버 20315) */
  canChangeRecurrenceType: boolean;
  isRecurrenceEndValid: boolean;
}

/** 세션 수정의 반복 설정·반복 종료 (PC 모달·모바일 페이지 공용) */
function SessionRecurrenceFields({
  form,
  options,
  onChange,
  currentRecurrenceType,
  canChangeRecurrenceType,
  isRecurrenceEndValid,
}: SessionRecurrenceFieldsProps) {
  return (
    <>
      <SelectDropdownField
        label="반복 설정"
        value={SESSION_RECURRENCE_LABEL[options.recurrenceType]}
        options={SESSION_RECURRENCE_OPTIONS.map((type) => ({
          key: type,
          label: SESSION_RECURRENCE_LABEL[type],
          disabled: !canChangeRecurrenceType && type !== currentRecurrenceType,
          onSelect: () => onChange({ recurrenceType: type }),
        }))}
      />
      {options.recurrenceType !== 'NONE' && (
        <ScheduleFormField label="반복 종료">
          <div className="flex flex-col gap-200">
            <CalendarPicker
              value={options.recurrenceEndDate}
              onChange={(v) => onChange({ recurrenceEndDate: v })}
              minDate={form.endDate}
              maxDate={addYearsToDateInput(form.startDate, 1)}
            />
            {!isRecurrenceEndValid && (
              <p className="typo-caption2 text-state-error">
                반복 종료 일자는 종료 일자 이후여야 합니다.
              </p>
            )}
          </div>
        </ScheduleFormField>
      )}
    </>
  );
}

export {
  SessionCardinalField,
  SessionRecurrenceFields,
  type SessionCardinalFieldProps,
  type SessionRecurrenceFieldsProps,
};
