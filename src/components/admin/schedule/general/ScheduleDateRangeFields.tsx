import { useId } from 'react';
import { cn } from '@/lib/cn';
import { DateTimeInput } from '@/components/ui/DateTimeInput';
import { isDateRangeValid } from '@/components/admin/schedule/modal/types';
import type { ScheduleFormState } from '@/components/admin/schedule/modal/types';

interface ScheduleDateRangeFieldsProps {
  form: ScheduleFormState;
  onFormChange: (patch: Partial<ScheduleFormState>) => void;
  /** 일자 선택란 아래에 표시할 추가 오류. 시작·종료 순서 오류가 있으면 그 오류를 먼저 표시 */
  errorMessage?: string;
  /**
   * page: 모바일 수정 페이지 시안 값 (Figma 16148:103725) — 묶음 간격 16, 라벨 위아래 6, 날짜 칸 120.
   * 기본값은 PC 수정·생성 모달에서 쓰던 값 그대로다.
   */
  variant?: 'default' | 'page';
}

function ScheduleDateRangeFields({
  form,
  onFormChange,
  errorMessage,
  variant = 'default',
}: ScheduleDateRangeFieldsProps) {
  const isPage = variant === 'page';
  const errorId = useId();
  // 6px은 spacing 토큰에 없는 시안 고정값이다.
  const labelClassName = isPage ? 'py-[6px]' : undefined;
  const dateClassName = isPage ? 'w-30' : undefined;

  const error = isDateRangeValid(form)
    ? errorMessage
    : '종료 일시는 시작 일시보다 이후여야 합니다.';

  return (
    <div className="flex flex-col gap-200">
      <div className={cn('tablet:flex-row flex flex-col', isPage ? 'gap-400' : 'gap-600')}>
        <DateTimeInput
          label="시작 일자"
          dateValue={form.startDate}
          timeValue={form.startTime}
          onDateChange={(v) => onFormChange({ startDate: v })}
          onTimeChange={(v) => onFormChange({ startTime: v })}
          labelClassName={labelClassName}
          dateClassName={dateClassName}
          describedBy={error ? errorId : undefined}
        />
        <DateTimeInput
          label="종료 일자"
          dateValue={form.endDate}
          timeValue={form.endTime}
          onDateChange={(v) => onFormChange({ endDate: v })}
          onTimeChange={(v) => onFormChange({ endTime: v })}
          labelClassName={labelClassName}
          dateClassName={dateClassName}
          describedBy={error ? errorId : undefined}
        />
      </div>
      {error && (
        <span id={errorId} className="typo-caption2 text-state-error">
          {error}
        </span>
      )}
    </div>
  );
}

export { ScheduleDateRangeFields, type ScheduleDateRangeFieldsProps };
