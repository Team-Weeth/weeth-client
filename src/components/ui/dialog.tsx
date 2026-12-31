'use client';

import * as React from 'react';
import type { ReactNode } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import DeleteIcon from '@/assets/icons/delete.svg';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import {
  AdminScopeBoundary,
  scopeEachChild,
  useIsAdminScope,
} from '@/providers/admin-scope-provider';
import { isInsideTourLayer, isTourTooltipOpen } from '@/tours/dom';
import { TourModalHold } from '@/components/tour/TourModalHold';

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  children,
  animateExit = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal> & {
  /** 닫힘 애니메이션이 끝날 때까지 마운트를 유지할지 여부. 기본은 닫는 즉시 제거 */
  animateExit?: boolean;
}) {
  const isAdminScope = useIsAdminScope();

  return (
    <DialogPrimitive.Portal data-slot="dialog-portal" {...props}>
      {animateExit ? (
        scopeEachChild(children, isAdminScope)
      ) : (
        <AdminScopeBoundary>{children}</AdminScopeBoundary>
      )}
    </DialogPrimitive.Portal>
  );
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-[80] bg-black/60',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  overlayClassName,
  children,
  showCloseButton = true,
  adminMobileFullscreen = true,
  animateExit,
  onPointerDownOutside,
  onInteractOutside,
  onEscapeKeyDown,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  overlayClassName?: string;
  /** admin 스코프에서 tablet 미만일 때 전체화면으로 전환할지 여부 (기본 true) */
  adminMobileFullscreen?: boolean;
  /** 닫힘 애니메이션이 끝날 때까지 마운트를 유지할지 여부. 기본은 닫는 즉시 제거 */
  animateExit?: boolean;
}) {
  const isAdminScope = useIsAdminScope();

  return (
    <DialogPortal data-slot="dialog-portal" animateExit={animateExit}>
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        data-slot="dialog-content"
        className={cn(
          'bg-container-neutral data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-[80] grid w-78.75 max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] rounded-lg border p-400 shadow-lg duration-200 outline-none sm:max-w-lg',
          isAdminScope &&
            adminMobileFullscreen &&
            'max-tablet:inset-0 max-tablet:top-0 max-tablet:left-0 max-tablet:h-screen max-tablet:w-screen max-tablet:max-w-none max-tablet:translate-x-0 max-tablet:translate-y-0 max-tablet:rounded-none max-tablet:border-0 max-tablet:px-0 max-tablet:pt-safe max-tablet:pb-safe',
          className,
        )}
        // 모달 안 요소를 가리키는 제품 투어가 떠 있는 동안 투어 조작으로 모달이 닫히지 않게 함
        // (툴팁·오버레이 클릭은 모달 바깥 클릭으로, ESC는 투어 닫기로만 처리)
        onPointerDownOutside={(event) => {
          if (isInsideTourLayer(event.target)) {
            event.preventDefault();
            return;
          }
          onPointerDownOutside?.(event);
        }}
        onInteractOutside={(event) => {
          if (isInsideTourLayer(event.target)) {
            event.preventDefault();
            return;
          }
          onInteractOutside?.(event);
        }}
        onEscapeKeyDown={(event) => {
          if (isTourTooltipOpen()) {
            event.preventDefault();
            return;
          }
          onEscapeKeyDown?.(event);
        }}
        {...props}
      >
        <TourModalHold />
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground absolute top-4 right-4 cursor-pointer rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none"
          >
            <Icon src={DeleteIcon} size={24} className="text-icon-normal" alt="Close" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

interface DialogHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  icon?: ReactNode;
  overline?: string;
  title?: ReactNode;
  description?: ReactNode;
  showClose?: boolean;
  closeClassName?: string;
  titleClassName?: string;
  onClose?: () => void;
  children?: ReactNode;
}

function DialogHeader({
  icon,
  overline,
  title,
  description,
  showClose = false,
  closeClassName,
  titleClassName,
  onClose,
  children,
  className,
  ...props
}: DialogHeaderProps) {
  const closeButton = showClose && (
    <DialogPrimitive.Close asChild onClick={onClose}>
      <button type="button" className="cursor-pointer">
        <Icon
          src={DeleteIcon}
          size={24}
          className={cn('text-icon-normal', closeClassName)}
          alt="Close"
        />
      </button>
    </DialogPrimitive.Close>
  );

  // If children provided, use custom content mode
  if (children) {
    return (
      <div
        data-slot="dialog-header"
        className={cn('flex items-center justify-between pb-400', className)}
        {...props}
      >
        <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>
        <div className="flex items-center gap-300">{children}</div>
        {closeButton}
      </div>
    );
  }

  return (
    <div
      data-slot="dialog-header"
      className={cn('flex items-start justify-between gap-300 pb-400', className)}
      {...props}
    >
      <div className="flex flex-col">
        {icon && <div className="mb-300">{icon}</div>}
        <div className="flex flex-col gap-200">
          {overline && <p className="typo-caption1 text-text-alternative">{overline}</p>}
          {title ? (
            <DialogPrimitive.Title asChild>
              <h2 className={cn('typo-sub1 text-text-strong', titleClassName)}>{title}</h2>
            </DialogPrimitive.Title>
          ) : (
            <DialogPrimitive.Title className="sr-only">Dialog</DialogPrimitive.Title>
          )}
          {description && <p className="typo-body2 text-text-alternative">{description}</p>}
        </div>
      </div>
      {closeButton}
    </div>
  );
}

function DialogBody({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dialog-body"
      className={cn('scrollbar-custom flex flex-col gap-300 overflow-y-auto py-400', className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface DialogFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  description?: string;
  pagination?: ReactNode;
  showDivider?: boolean;
  showCloseButton?: boolean;
}

function DialogFooter({
  children,
  description,
  pagination,
  showDivider = false,
  showCloseButton = false,
  className,
  ...props
}: DialogFooterProps) {
  return (
    <div data-slot="dialog-footer" className={cn('flex flex-col', className)} {...props}>
      {showDivider && <Divider />}
      <div className="flex flex-col gap-[10px] pt-[10px]">
        {children}
        {description && (
          <p className="typo-caption2 text-text-alternative text-center">{description}</p>
        )}
        {showCloseButton && (
          <DialogPrimitive.Close asChild>
            <Button variant="secondary">Close</Button>
          </DialogPrimitive.Close>
        )}
      </div>
      {pagination && <div data-slot="dialog-pagination">{pagination}</div>}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
export type { DialogHeaderProps, DialogFooterProps };
