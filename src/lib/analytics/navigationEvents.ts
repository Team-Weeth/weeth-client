import { trackGA } from '@/lib/analytics/ga';

/** 운영진 → 유저 페이지 전환 경로. */
export type AdminExitSource = 'lnb' | 'header';

export function trackAdminExit(clubId: string, source: AdminExitSource) {
  trackGA('admin_exit_to_home', { club_id: clubId, source });
}
