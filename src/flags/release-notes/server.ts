import 'server-only';

import { unstable_cache } from 'next/cache';
import { getDevFlagOverrides } from '@/flags/club-features/server';
import { getFeatureFlags } from '@/lib/flagsmith';

/** Flagsmith 기능 이름. 릴리즈 노트(공개 페이지와 랜딩 메뉴)를 서비스 전체에서 켜고 끄는 스위치다. */
export const RELEASE_NOTES_ENABLED_FLAG = 'release_notes_enabled';

/**
 * 릴리즈 노트를 보일지. 기능 노출 플래그라 환경 ID가 없거나 Flagsmith 조회에 실패하면 닫는다.
 * 그래서 환경마다 `release_notes_enabled`를 만들고 켜야 열린다.
 */
export async function isReleaseNotesEnabled() {
  const flags = await getFeatureFlags([RELEASE_NOTES_ENABLED_FLAG]);
  return flags[RELEASE_NOTES_ENABLED_FLAG] === true;
}

// 랜딩을 정적 페이지로 유지하려고 조회 결과를 1분 동안 캐시한다.
const getCachedReleaseNotesEnabled = unstable_cache(
  isReleaseNotesEnabled,
  ['release-notes-enabled'],
  { revalidate: 60 },
);

/**
 * 공개 페이지와 랜딩 메뉴에서 쓰는 조회. 동아리가 없는 화면이라 club identity 없이 서비스 전체 값을 본다.
 * 덮어쓰기가 허용된 환경(로컬·dev 배포)에서는 개발용 플래그 패널의 값을 따른다. 운영은 쿠키를 읽지 않는다.
 */
export async function isReleaseNotesVisible() {
  const override = (await getDevFlagOverrides())[RELEASE_NOTES_ENABLED_FLAG];
  if (override !== undefined) return override;
  return getCachedReleaseNotesEnabled();
}
