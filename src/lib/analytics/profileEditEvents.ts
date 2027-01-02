import { trackGA } from '@/lib/analytics/ga';

/**
 * 이벤트가 난 수정 화면
 * - my_info_edit: '내 정보 수정' 통합 화면(B안)
 * - profile_modal: 프로필 관리의 프로필 수정 창(PC)
 * - profile_page: 프로필 관리의 프로필 수정 페이지(모바일)
 */
export type ProfileEditScreen = 'my_info_edit' | 'profile_modal' | 'profile_page';

/**
 * 수정 화면에 들어온 경로. 링크의 `?from=` 값으로 넘긴다.
 * - mypage_menu: 마이페이지 더보기 메뉴
 * - home_profile_incomplete: 홈의 '프로필 정보가 없습니다' 안내
 * - profile_management: 프로필 관리의 프로필 카드
 * - direct: 그 외(주소 직접 입력, 새로고침 등)
 */
export type ProfileEditEntryPoint =
  | 'mypage_menu'
  | 'home_profile_incomplete'
  | 'profile_management'
  | 'direct';

const PROFILE_EDIT_ENTRY_POINTS = [
  'mypage_menu',
  'home_profile_incomplete',
  'profile_management',
] as const;

/** `?from=` 값을 진입 경로로 바꾼다. 모르는 값은 direct로 본다. */
export function toProfileEditEntryPoint(value: string | null): ProfileEditEntryPoint {
  return PROFILE_EDIT_ENTRY_POINTS.find((entryPoint) => entryPoint === value) ?? 'direct';
}

interface ProfileEditEventContext {
  clubId: string;
  screen: ProfileEditScreen;
}

interface ProfileEditOpenEvent extends ProfileEditEventContext {
  entryPoint: ProfileEditEntryPoint;
  /** 개인정보 필수 항목 중 비어 있는 것이 있었는지. 개인정보를 다루지 않는 화면은 null */
  personalInfoIncomplete: boolean | null;
  emptyRequiredCount: number;
}

interface ProfileEditSaveEvent extends ProfileEditEventContext {
  profileChanged: boolean;
  personalInfoChanged: boolean;
  /** 비어 있던 소개글을 새로 썼는지 */
  bioAdded: boolean;
}

interface ProfileEditExitEvent extends ProfileEditEventContext {
  /** 무언가 고친 뒤 저장하지 않고 나갔는지 */
  wasEditing: boolean;
  emptyRequiredCount: number;
}

/** 수정 화면이 열림 */
export function trackProfileEditOpen({
  clubId,
  screen,
  entryPoint,
  personalInfoIncomplete,
  emptyRequiredCount,
}: ProfileEditOpenEvent) {
  trackGA('profile_edit_open', {
    club_id: clubId,
    screen,
    entry_point: entryPoint,
    personal_info_incomplete: personalInfoIncomplete,
    empty_required_count: emptyRequiredCount,
  });
}

/** 저장 성공. 무엇을 바꿨는지 여부만 남기고 입력값은 보내지 않는다. */
export function trackProfileEditSave({
  clubId,
  screen,
  profileChanged,
  personalInfoChanged,
  bioAdded,
}: ProfileEditSaveEvent) {
  trackGA('profile_edit_save', {
    club_id: clubId,
    screen,
    profile_changed: profileChanged,
    personal_info_changed: personalInfoChanged,
    bio_added: bioAdded,
  });
}

/** 저장하지 않고 나감 */
export function trackProfileEditExit({
  clubId,
  screen,
  wasEditing,
  emptyRequiredCount,
}: ProfileEditExitEvent) {
  trackGA('profile_edit_exit', {
    club_id: clubId,
    screen,
    was_editing: wasEditing,
    empty_required_count: emptyRequiredCount,
  });
}
