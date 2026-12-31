'use client';

import { type ChangeEvent, type TextareaHTMLAttributes, useEffect, useRef, useState } from 'react';
import CloseCircleIcon from '@/assets/icons/close_circle.svg';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

const baseStyles = cn(
  'w-full bg-container-neutral text-text-normal',
  'rounded-sm border border-transparent px-300 py-200',
  'placeholder:text-text-alternative',
  'focus:outline-none focus:border-brand-primary',
  'disabled:bg-container-neutral disabled:text-text-disabled disabled:cursor-not-allowed',
  'transition-colors',
);

const wrapperStyles = cn(
  'flex w-full items-end gap-200',
  'bg-container-neutral text-text-normal',
  'rounded-sm border border-transparent px-400 py-200',
  'focus-within:border-brand-primary',
  'transition-colors',
);

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  clearable?: boolean;
  autoGrow?: boolean;
  wrapperClassName?: string;
  ref?: React.Ref<HTMLTextAreaElement>;
}

function Textarea({
  className,
  clearable,
  autoGrow,
  wrapperClassName,
  ref,
  rows = 4,
  ...props
}: TextareaProps) {
  // typo-* 유틸리티끼리는 tailwind-merge가 병합하지 못하고 CSS 선언 순서로 결정되므로, 지정한 경우 기본값을 빼준다.
  const hasTypo = className?.split(' ').some((c) => c.startsWith('typo-'));
  const typoClass = hasTypo ? undefined : 'typo-body2';
  const innerRef = useRef<HTMLTextAreaElement>(null);
  const [internalValue, setInternalValue] = useState(() => String(props.defaultValue ?? ''));

  const isControlled = props.value !== undefined;

  const setRef = (el: HTMLTextAreaElement | null) => {
    (innerRef as React.MutableRefObject<HTMLTextAreaElement | null>).current = el;
    if (typeof ref === 'function') {
      ref(el);
    } else if (ref && typeof ref === 'object') {
      (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current = el;
    }
  };

  const resizeToContent = () => {
    const el = innerRef.current;
    if (!el || !autoGrow) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
    // max-height에 막혀 더 자라지 못하면 넘친 내용을 스크롤로 볼 수 있게 한다.
    const maxHeight = parseFloat(getComputedStyle(el).maxHeight);
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : '';
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- resizeToContent reads autoGrow and innerRef internally
  useEffect(resizeToContent, [props.value]);

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    if (!isControlled) setInternalValue(e.target.value);
    props.onChange?.(e);
    resizeToContent();
  };

  const showClear = clearable
    ? isControlled
      ? String(props.value).length > 0
      : internalValue.length > 0
    : false;

  const clearDisabled = props.disabled || props.readOnly;

  const handleClear = () => {
    const el = innerRef.current;
    if (!el) return;

    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    )?.set;
    setter?.call(el, '');
    el.dispatchEvent(new Event('input', { bubbles: true }));

    if (!isControlled) setInternalValue('');
    if (autoGrow) el.style.height = 'auto';
    el.focus();
  };

  if (clearable) {
    return (
      <div
        className={cn(
          wrapperStyles,
          typoClass,
          props.disabled && 'bg-container-neutral text-text-disabled cursor-not-allowed',
          wrapperClassName,
        )}
      >
        <textarea
          ref={setRef}
          className={cn(
            'block w-full resize-none bg-transparent p-0',
            'text-text-normal',
            typoClass,
            'placeholder:text-text-alternative',
            'focus:outline-none',
            'disabled:text-text-disabled disabled:cursor-not-allowed',
            autoGrow ? 'overflow-hidden' : 'scrollbar-custom overflow-y-auto',
            className,
          )}
          rows={rows}
          {...props}
          onChange={handleChange}
        />
        <button
          type="button"
          disabled={clearDisabled}
          onClick={handleClear}
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            'flex h-500 shrink-0 cursor-pointer items-center transition-colors',
            'text-icon-alternative hover:text-icon-normal',
            showClear && !clearDisabled ? 'visible' : 'invisible',
          )}
          aria-label="입력 내용 지우기"
        >
          <Icon src={CloseCircleIcon} size={16} className="text-icon-alternative" />
        </button>
      </div>
    );
  }

  return (
    <textarea
      ref={setRef}
      className={cn(
        baseStyles,
        typoClass,
        'block resize-none',
        autoGrow ? 'overflow-hidden' : 'scrollbar-custom overflow-y-auto',
        className,
      )}
      rows={rows}
      {...props}
      onChange={handleChange}
    />
  );
}

export { Textarea, type TextareaProps };
