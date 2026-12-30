'use client';

import Link from 'next/link';

import { Icon } from '@/components/ui/Icon';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip';
import { cn } from '@/lib/cn';
import PeopleIcon from '@/assets/icons/people.svg';

interface NavItemProps {
  icon: typeof PeopleIcon;
  label: string;
  path: string;
  isActive?: boolean;
  collapsed?: boolean;
  external?: boolean;
  openInWindow?: boolean;
  onClick?: () => void;
}

function NavItem({
  icon,
  label,
  path,
  isActive = false,
  collapsed = false,
  external = false,
  openInWindow = false,
  onClick,
}: NavItemProps) {
  const iconEl = (
    <Icon
      src={icon}
      size={24}
      className={cn('shrink-0', isActive ? 'text-icon-normal' : 'text-icon-alternative')}
    />
  );

  const labelEl = !collapsed && (
    <span className={cn('typo-sub3 whitespace-nowrap', isActive && 'font-bold')}>{label}</span>
  );

  const cls = cn(
    // 세로 공간이 부족해도 눌리지 않도록 shrink-0을 유지한다.
    'flex w-full shrink-0 items-center rounded-md transition-colors text-text-normal hover:bg-container-neutral-interaction',
    collapsed ? 'justify-center p-400' : 'gap-300 px-400 py-[14px]',
    isActive && 'bg-container-neutral-interaction',
  );

  let el: React.ReactNode;

  if (openInWindow) {
    el = (
      <button
        className={cn(cls, 'cursor-pointer')}
        onClick={() => window.open(path, '_blank', 'noopener,noreferrer')}
      >
        {iconEl}
        {labelEl}
      </button>
    );
  } else if (onClick) {
    el = (
      <button type="button" className={cn(cls, 'cursor-pointer')} onClick={onClick}>
        {iconEl}
        {labelEl}
      </button>
    );
  } else if (external) {
    el = (
      <Link href={path} className={cls} target="_blank" rel="noopener noreferrer" onClick={onClick}>
        {iconEl}
        {labelEl}
      </Link>
    );
  } else {
    el = (
      <Link href={path} className={cls} onClick={onClick}>
        {iconEl}
        {labelEl}
      </Link>
    );
  }

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{el}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={6} align="center" variant="dark">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  }

  return el;
}

export { NavItem, type NavItemProps };
