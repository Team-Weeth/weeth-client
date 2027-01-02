export const CLUB_FEATURE_FLAGS = {
  warningEnabled: 'club_warning_enabled',
  // 서비스 피드백 A/B: ON이면 FAB(A안), OFF면 마이페이지 설정 항목(B안)을 노출한다.
  // 유저 단위 % Split으로 배정하므로 user:{userId} identity로 조회한다.
  feedbackFabEnabled: 'feedback_fab_enabled',
  // 왁뿌볼 이벤트 진입점(상단 띠배너·GNB 이벤트 탭·홈 팝업). 게임 운영 스위치와 같은 플래그라
  // 게임을 닫으면 진입점도 함께 사라진다. 게임 화면(`isWaxEnabled`)과 달리 조회에 실패하면 숨긴다.
  waxEventEnabled: 'wax_enabled',
  // 릴리즈 노트(업데이트 노트) 공개 스위치. 서비스 전체 값이라 동아리 화면의 진입점(FAB 메뉴)에서 읽는다.
  // 동아리 없는 화면(랜딩·공개 페이지)은 `@/flags/release-notes/server`가 같은 플래그를 직접 조회한다.
  releaseNotesEnabled: 'release_notes_enabled',
} as const;

/** user:{userId} identity로 조회하는 플래그. 나머지는 club:{clubId} identity로 조회한다. */
export const USER_SCOPED_FLAGS = ['feedbackFabEnabled'] as const satisfies ReadonlyArray<
  keyof typeof CLUB_FEATURE_FLAGS
>;

export type ClubFeatures = { [K in keyof typeof CLUB_FEATURE_FLAGS]: boolean };

export const DEFAULT_CLUB_FEATURES: ClubFeatures = {
  warningEnabled: false,
  feedbackFabEnabled: false,
  waxEventEnabled: false,
  releaseNotesEnabled: false,
};
