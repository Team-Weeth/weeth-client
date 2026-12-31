import { cn } from '@/lib/cn';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';

interface ScheduleTextareaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  /** page: 모바일 수정 페이지 시안 값 — 입력칸과 글자 수 사이 8 (기본 4) */
  variant?: 'default' | 'page';
}

function ScheduleTextareaField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  variant = 'default',
}: ScheduleTextareaFieldProps) {
  const handleChange = (nextValue: string) => {
    onChange(maxLength === undefined ? nextValue : nextValue.slice(0, maxLength));
  };

  return (
    <ScheduleFormField label={label}>
      <textarea
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className="bg-container-neutral typo-body1 placeholder:text-text-alternative text-text-normal h-37.5 w-full resize-none rounded-sm px-400 py-300 focus:outline-none"
      />
      {maxLength !== undefined && (
        <span
          className={cn(
            'typo-caption2 text-text-alternative self-end',
            variant === 'page' ? 'mt-200' : 'mt-100',
          )}
        >
          {Math.min(value.length, maxLength)}/{maxLength}
        </span>
      )}
    </ScheduleFormField>
  );
}

export { ScheduleTextareaField, type ScheduleTextareaFieldProps };
