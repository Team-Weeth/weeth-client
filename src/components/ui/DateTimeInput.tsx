'use client';

import { cn } from '@/lib/cn';
import { CalendarPicker } from '@/components/ui/CalendarPicker';
import { TimePicker } from '@/components/ui/TimePicker';

interface DateTimeInputProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  dateValue: string;
  timeValue: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  /** 라벨 줄에 추가할 className */
  labelClassName?: string;
  /** 날짜 선택 버튼에 추가할 className */
  dateClassName?: string;
  /** 날짜·시간 선택 버튼을 설명하는 요소(오류 문구 등)의 id */
  describedBy?: string;
}

function DateTimeInput({
  className,
  label,
  dateValue,
  timeValue,
  onDateChange,
  onTimeChange,
  labelClassName,
  dateClassName,
  describedBy,
  ...props
}: DateTimeInputProps) {
  return (
    <div className={cn('flex flex-col', className)} {...props}>
      <div className={cn('flex items-center px-100 py-200', labelClassName)}>
        <span className="typo-sub3 text-text-normal">{label}</span>
      </div>
      <div className="flex items-center gap-200">
        <CalendarPicker
          value={dateValue}
          onChange={onDateChange}
          className={dateClassName}
          aria-describedby={describedBy}
        />
        <TimePicker value={timeValue} onChange={onTimeChange} aria-describedby={describedBy} />
      </div>
    </div>
  );
}

export { DateTimeInput, type DateTimeInputProps };
