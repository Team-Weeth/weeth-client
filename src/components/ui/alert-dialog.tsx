'use client';

import * as React from 'react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import Image from 'next/image';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { Button, type ButtonProps } from '@/components/ui/Button';
import { TourModalHold } from '@/components/tour/TourModalHold';
import {
  AdminScopeBoundary,
  scopeEachChild,
  useIsAdminScope,
} from '@/providers/admin-scope-provider';
import InfoIcon from '@/assets/icons/info.svg';
import DeleteIcon from '@/assets/icons/delete_forever.svg';

const alertDialogIconVariants = cva('', {
  variants: {
    status: {
      default: '',
      danger: '',
    },
  },
  defaultVariants: {
    status: 'default',
  },
});

type AlertStatus = NonNullable<VariantProps<typeof alertDialogIconVariants>['status']>;

const AlertDialogContext = React.createContext<{ status: AlertStatus }>({
  status: 'default',
});

const statusConfigs: Record<
  AlertStatus,
  {
    title: string;
    description: string;
    icon: typeof InfoIcon;
    actionVariant: ButtonProps['variant'];
  }
> = {
  default: {
    title: '변경 사항을 적용하시겠어요?',
    description: "선택한 내용이 저장됩니다.\n진행하시려면 '확인'을 눌러주세요.",
    icon: InfoIcon,
    actionVariant: 'primary',
  },
  danger: {
    title: '이 게시글을 삭제하시겠어요?',
    description: '삭제된 게시글은 복구할 수 없습니다.\n신중히 확인 후 진행해 주세요.',
    icon: DeleteIcon,
    actionVariant: 'danger',
  },
};

interface AlertDialogProps extends React.ComponentProps<typeof AlertDialogPrimitive.Root> {
  status?: VariantProps<typeof alertDialogIconVariants>['status'];
  trigger?: React.ReactElement;
  title?: string;
  description?: string;
}

function AlertDialog({
  status = 'default',
  trigger,
  title,
  description,
  children,
  ...props
}: AlertDialogProps) {
  const resolvedStatus = status ?? 'default';
  const defaults = statusConfigs[resolvedStatus];
  const resolvedTitle = title ?? defaults.title;
  const resolvedDescription = description ?? defaults.description;

  return (
    <AlertDialogContext.Provider value={{ status: resolvedStatus }}>
      <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props}>
        {trigger != null && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
        {trigger != null || title != null || description != null ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {resolvedTitle.split('\n').map((line, i, arr) => (
                  <React.Fragment key={i}>
                    {line}
                    {i < arr.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {resolvedDescription.split('\n').map((line, i, arr) => (
                  <React.Fragment key={i}>
                    {line}
                    {i < arr.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>{children}</AlertDialogFooter>
          </AlertDialogContent>
        ) : (
          children
        )}
      </AlertDialogPrimitive.Root>
    </AlertDialogContext.Provider>
  );
}

function AlertDialogTrigger({
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />;
}

function AlertDialogPortal({
  children,
  animateExit = false,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Portal> & {
  /** 닫힘 애니메이션이 끝날 때까지 마운트를 유지할지 여부. 기본은 닫는 즉시 제거 */
  animateExit?: boolean;
}) {
  const isAdminScope = useIsAdminScope();

  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props}>
      {animateExit ? (
        scopeEachChild(children, isAdminScope)
      ) : (
        <AdminScopeBoundary>{children}</AdminScopeBoundary>
      )}
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return (
    <AlertDialogPrimitive.Overlay
      data-slot="alert-dialog-overlay"
      className={cn(
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-[80] bg-black/50',
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content>) {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        className={cn(
          'bg-background border-line data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-[80] grid w-[339px] max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-300 rounded-lg border p-500 pb-400 duration-200',
          className,
        )}
        style={{ boxShadow: 'var(--shadow-dialog)' }}
        {...props}
      >
        <TourModalHold />
        {children}
      </AlertDialogPrimitive.Content>
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  const { status } = React.useContext(AlertDialogContext);
  const Icon = statusConfigs[status].icon;

  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col items-center gap-400', className)}
      {...props}
    >
      <Image
        src={Icon}
        alt=""
        width={48}
        height={48}
        className={alertDialogIconVariants({ status })}
      />
      <div className="flex flex-col items-center gap-200 text-center">{props.children}</div>
    </div>
  );
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn('border-line flex flex-col gap-200 border-t pt-200', className)}
      {...props}
    />
  );
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn('typo-sub1 text-text-strong', className)}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn('typo-body2 text-text-alternative mb-1', className)}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  variant,
  size = 'lg',
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> &
  Pick<ButtonProps, 'variant' | 'size'>) {
  const { status } = React.useContext(AlertDialogContext);
  const defaultVariant = variant ?? statusConfigs[status].actionVariant;

  return (
    <AlertDialogPrimitive.Action asChild data-slot="alert-dialog-action">
      <Button variant={defaultVariant} size={size} className={cn('w-full', className)} {...props} />
    </AlertDialogPrimitive.Action>
  );
}

function AlertDialogCancel({
  className,
  variant = 'secondary',
  size = 'lg',
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel> &
  Pick<ButtonProps, 'variant' | 'size'>) {
  return (
    <AlertDialogPrimitive.Cancel asChild data-slot="alert-dialog-cancel">
      <Button variant={variant} size={size} className={cn('w-full', className)} {...props} />
    </AlertDialogPrimitive.Cancel>
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};

export type { AlertDialogProps };
