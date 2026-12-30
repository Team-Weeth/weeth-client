'use client';

import { Children, createContext, use, type ReactNode } from 'react';
import { Slot } from 'radix-ui';

const AdminScopeContext = createContext(false);

function AdminScopeProvider({ children }: { children: ReactNode }) {
  return <AdminScopeContext value={true}>{children}</AdminScopeContext>;
}

function useIsAdminScope() {
  return use(AdminScopeContext);
}

function AdminScopeBoundary({ children }: { children: ReactNode }) {
  const isAdmin = useIsAdminScope();
  if (!isAdmin) return <>{children}</>;
  return <div data-admin>{children}</div>;
}

/**
 * AdminScopeBoundary와 같은 역할을 감싸는 div 없이 자식 요소마다 적용.
 * Radix Portal은 직계 자식의 애니메이션이 끝날 때까지만 마운트를 유지하므로,
 * 애니메이션이 없는 div로 감싸면 닫힘 애니메이션 전에 전부 제거됨
 */
function scopeEachChild(children: ReactNode, isAdmin: boolean) {
  if (!isAdmin) return Children.toArray(children);
  return Children.map(children, (child) => <Slot.Root data-admin>{child}</Slot.Root>);
}

export { scopeEachChild, AdminScopeBoundary, AdminScopeProvider, useIsAdminScope };
