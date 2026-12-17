'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { FocusScope } from 'radix-ui/internal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { AdminScopeBoundary } from '@/providers/admin-scope-provider';

import type { TooltipRenderProps } from 'react-joyride';

const tourTooltipVariants = cva(
  'bg-container-floating text-text-on-floating border-floating-border flex w-(--tour-tooltip-width) flex-col gap-300 rounded-md border p-400 shadow-md',
  {
    variants: {
      tone: {
        default: '',
        brand: 'border-brand-primary',
      },
    },
    defaultVariants: {
      tone: 'default',
    },
  },
);

interface TourTooltipProps extends TooltipRenderProps, VariantProps<typeof tourTooltipVariants> {
  className?: string;
}

function TourTooltip({
  index,
  size,
  isLastStep,
  step,
  tooltipProps,
  primaryProps,
  skipProps,
  tone,
  className,
}: TourTooltipProps) {
  return (
    <AdminScopeBoundary>
      <div {...tooltipProps} className={cn(tourTooltipVariants({ tone }), className)}>
        <span className="typo-caption1 text-text-alternative">
          {index + 1}/{size}
        </span>
        {step.title ? <strong className="typo-sub3">{step.title}</strong> : null}
        <div className="typo-body2 break-keep">{step.content}</div>
        <div className="flex items-center justify-end gap-200">
          {size > 1 && !isLastStep ? (
            <Button {...skipProps} variant="tertiary" size="sm">
              건너뛰기
            </Button>
          ) : null}
          <Button {...primaryProps} variant="primary" size="sm">
            {isLastStep ? '시작하기' : '다음'}
          </Button>
        </div>
      </div>
    </AdminScopeBoundary>
  );
}

/**
 * 모달 안 요소를 가리키는 투어용 툴팁. 모달(Radix Dialog)의 포커스 가두기는 더 나중에 마운트된
 * FocusScope가 있으면 멈추므로, 툴팁을 FocusScope로 감싸 키보드로 툴팁 버튼에 갈 수 있게 함
 * 툴팁이 사라지면 모달의 포커스 가두기가 다시 동작
 */
function DialogTourTooltip(props: TourTooltipProps) {
  return (
    <FocusScope.FocusScope asChild loop trapped>
      <div>
        <TourTooltip {...props} />
      </div>
    </FocusScope.FocusScope>
  );
}

export { DialogTourTooltip, TourTooltip, tourTooltipVariants, type TourTooltipProps };
