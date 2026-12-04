import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import { cn } from '@/lib/cn';

interface ScheduleTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  error?: string;
  /** page: 모바일 수정 페이지 시안 값 — 입력칸과 글자 수 사이 8 (기본 4) */
  variant?: 'default' | 'page';
}

// TODO: label, maxLength 표시되는 공용 인풋 컴포넌트 만들기
function ScheduleTextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  className,
  error,
  variant = 'default',
}: ScheduleTextFieldProps) {
  const handleChange = (nextValue: string) => {
    onChange(maxLength === undefined ? nextValue : nextValue.slice(0, maxLength));
  };

  return (
    <ScheduleFormField label={label}>
      <input
        type="text"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={cn(
          'bg-container-neutral typo-body1 placeholder:text-text-alternative text-text-normal h-12 w-full rounded-sm px-400 py-300 focus:outline-none',
          error && 'ring-state-error ring-1',
          className,
        )}
      />
      {(error || maxLength !== undefined) && (
        <div
          className={cn(
            'flex items-center justify-between px-100',
            variant === 'page' ? 'mt-200' : 'mt-100',
          )}
        >
          {error ? <span className="typo-caption2 text-state-error">{error}</span> : <span />}
          {maxLength !== undefined && (
            <span className="typo-caption2 text-text-alternative">
              {Math.min(value.length, maxLength)}/{maxLength}
            </span>
          )}
        </div>
      )}
    </ScheduleFormField>
  );
}

export { ScheduleTextField, type ScheduleTextFieldProps };
