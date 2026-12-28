import type { ReactNode } from 'react';

import { DuesSetupOwnerGuard } from '@/components/admin/dues/setup/DuesSetupOwnerGuard';

export default function DuesSetupLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <DuesSetupOwnerGuard>{children}</DuesSetupOwnerGuard>;
}
