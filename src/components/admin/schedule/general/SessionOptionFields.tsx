'use client';

import { CalendarPicker } from '@/components/ui/CalendarPicker';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import { SelectDropdownField } from '@/components/admin/schedule/general/SelectDropdownField';
import {
  SESSION_RECURRENCE_LABEL,
  SESSION_RECURRENCE_OPTIONS,
} from '@/constants/admin/session.constants';
import { addYearsToDateInput } from '@/utils/shared/date';
import type { ScheduleFormState } from '@/components/admin/schedule/modal/types';
import type { SessionOptionsState } from '@/hooks/admin/useEditSessionForm';
import type { SessionRecurrenceType } from '@/types/admin/session';

// TODO: [API] 일반 일정 수정 요청에 기수가 추가되면 CardinalSelectField로 교체 (WTH-128)
/** 일반 일정 수정의 기수 표시. 서버가 기수 변경을 받지 않아 읽기 전용 */
function CardinalReadOnlyField({ value }: { value: number }) {
  return (
    <ScheduleFormField label="기수">
      <p className="typo-button2 text-text-alternative px-100">{value}기</p>
    </ScheduleFormField>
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

export { CardinalReadOnlyField, SessionRecurrenceFields, type SessionRecurrenceFieldsProps };
