'use client';

import ArrowDownIcon from '@/assets/icons/arrow_down.svg';
import { ScheduleFormField } from '@/components/admin/schedule/general/ScheduleFormField';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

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
            aria-label={`${label} ${value}`}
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

export { SelectDropdownField, type SelectDropdownFieldProps };
