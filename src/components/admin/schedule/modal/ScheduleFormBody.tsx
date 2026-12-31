import { cn } from '@/lib/cn';
import { ScheduleDateRangeFields } from '@/components/admin/schedule/general/ScheduleDateRangeFields';
import { ScheduleTextField } from '@/components/admin/schedule/general/ScheduleTextField';
import { ScheduleTextareaField } from '@/components/admin/schedule/general/ScheduleTextareaField';
import { SCHEDULE_FIELD_LIMITS } from '@/utils/admin/scheduleFormUtils';
import type { ScheduleFormState } from './types';

interface ScheduleFormBodyProps {
  form: ScheduleFormState;
  onFormChange: (patch: Partial<ScheduleFormState>) => void;
  titleLabel: string;
  titlePlaceholder: string;
  className?: string;
  /** page: 모바일 수정 페이지 시안 간격. 기본값은 PC 모달 */
  variant?: 'default' | 'page';
  /** 제목 아래에 넣을 필드 (세션 수정의 기수) */
  afterTitle?: React.ReactNode;
  /** 시작·종료 일자 선택란 아래에 표시할 오류 */
  dateRangeError?: string;
  /** 시작·종료 일자 아래에 넣을 필드 (세션 수정의 반복 설정) */
  afterDateRange?: React.ReactNode;
}

function ScheduleFormBody({
  form,
  onFormChange,
  titleLabel,
  titlePlaceholder,
  className,
  variant = 'default',
  afterTitle,
  dateRangeError,
  afterDateRange,
}: ScheduleFormBodyProps) {
  return (
    <div className={cn('flex flex-col gap-400 py-400', className)}>
      <ScheduleTextField
        label={titleLabel}
        value={form.title}
        onChange={(v) => onFormChange({ title: v })}
        placeholder={titlePlaceholder}
        maxLength={SCHEDULE_FIELD_LIMITS.title}
        variant={variant}
      />
      {afterTitle}

      <ScheduleDateRangeFields
        form={form}
        onFormChange={onFormChange}
        errorMessage={dateRangeError}
        variant={variant}
      />
      {afterDateRange}

      <ScheduleTextField
        label="모임 장소 (선택)"
        value={form.location}
        onChange={(v) => onFormChange({ location: v })}
        placeholder="장소를 입력해 주세요"
        maxLength={SCHEDULE_FIELD_LIMITS.location}
        variant={variant}
      />

      <ScheduleTextareaField
        label="일정 설명 (선택)"
        value={form.content}
        onChange={(v) => onFormChange({ content: v })}
        placeholder="일정에 대한 설명을 입력해 주세요"
        maxLength={SCHEDULE_FIELD_LIMITS.content}
        variant={variant}
      />
    </div>
  );
}

export { ScheduleFormBody, type ScheduleFormBodyProps };
