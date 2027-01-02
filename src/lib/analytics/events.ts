import type { AttendanceMethod } from '@/lib/analytics/attendanceEvents';
import type { LoginMethod } from '@/lib/analytics/authEvents';
import type { FeedbackVariant } from '@/lib/analytics/feedbackEvents';
import type { ProfileEditEntryPoint, ProfileEditScreen } from '@/lib/analytics/profileEditEvents';
import type {
  WaxEntry,
  WaxGroupEntry,
  WaxRankingTrigger,
  WaxRankingView,
  WaxShareMethod,
  WaxWeethPlacement,
} from '@/lib/analytics/waxEvents';
import type { TourScope } from '@/tours/types';
import type { BoardType } from '@/types/board';
import type { FeedbackChannel } from '@/types/feedback';
import type { FailureReason, Origin } from 'react-joyride';

/**
 * GA4 커스텀 이벤트 이름 → 파라미터 매핑. 커스텀 이벤트의 단일 소스다.
 * 값은 GA4 제약에 맞춰 기본형(string/number/boolean/null)만 사용한다.
 * 가입·게시판·출석 이벤트는 각 계측 작업(WTH-62~64)에서 이 맵에 항목을 추가한다.
 */
export interface AnalyticsEventParams {
  // 투어 (src/tours/analytics.ts)
  tour_started: TourEventParams & { step_count: number };
  tour_step_viewed: TourEventParams & { step_id: string; step_index: number };
  tour_completed: TourEventParams & { duration_ms: number };
  tour_skipped: TourEventParams & { step_id: string; step_index: number; origin: Origin | null };
  tour_step_failed: TourEventParams & { step_id: string; reason: FailureReason };

  // 서비스 피드백 (src/lib/analytics/feedbackEvents.ts)
  feedback_entry_clicked: FeedbackEventParams;
  feedback_opened: FeedbackEventParams;
  feedback_submitted: FeedbackEventParams & { channel: FeedbackChannel; content_length: number };

  // 가입 퍼널 (src/lib/analytics/authEvents.ts)
  sign_up_start: SignUpEventParams;
  sign_up_submit: SignUpEventParams;
  sign_up_complete: SignUpEventParams;
  login: { method: LoginMethod };
  club_create: { club_id: string };

  // 게시판 (src/lib/analytics/boardEvents.ts)
  post_write_start: Omit<PostEventParams, 'post_id'>;
  post_create: PostEventParams;
  comment_create: PostEventParams & { is_reply: boolean };
  post_view: PostEventParams;

  // 출석·마이페이지 (src/lib/analytics/attendanceEvents.ts)
  attendance_check: AttendanceEventParams;
  attendance_fail: AttendanceEventParams & { error_code: number | null };

  // 내 정보 수정 (src/lib/analytics/profileEditEvents.ts) — WTH-111 배포 전후 비교 지표
  profile_edit_open: ProfileEditEventParams & {
    entry_point: ProfileEditEntryPoint;
    personal_info_incomplete: boolean | null;
    empty_required_count: number;
  };
  profile_edit_save: ProfileEditEventParams & {
    profile_changed: boolean;
    personal_info_changed: boolean;
    bio_added: boolean;
  };
  profile_edit_exit: ProfileEditEventParams & {
    was_editing: boolean;
    empty_required_count: number;
  };

  // 왁뿌볼 미니게임 (src/lib/analytics/waxEvents.ts)
  // GA4 맞춤 측정기준은 속성 전체가 공유하므로 다른 기능과 섞이지 않게 wax_를 붙인다.
  wax_join: { wax_entry: WaxEntry; wax_group: WaxGroupEntry };
  wax_group_create: { wax_entry: WaxEntry };
  wax_group_share: { wax_share_method: WaxShareMethod };
  wax_ranking_view: { wax_ranking_tab: WaxRankingView; wax_ranking_trigger: WaxRankingTrigger };
  wax_weeth_click: { wax_placement: WaxWeethPlacement };
}

export type AnalyticsEventName = keyof AnalyticsEventParams;

/** 투어 이벤트 공통 파라미터. */
interface TourEventParams {
  tour_id: string;
  tour_version: number;
  club_id: string;
  scope: TourScope;
}

/** 피드백 이벤트 공통 파라미터. */
interface FeedbackEventParams {
  variant: FeedbackVariant;
  club_id: string;
}

/** 가입 퍼널 공통 파라미터. 초대 플로우가 아니면 null. */
interface SignUpEventParams {
  intent: string | null;
  club_id: string | null;
}

/** 게시판 이벤트 공통 파라미터. board_type은 게시판 목록 로딩 전이면 null. */
interface PostEventParams {
  club_id: string;
  board_id: number;
  board_type: BoardType | null;
  post_id: number;
}

/** 출석 이벤트 공통 파라미터. method로 QR·코드 출석을 구분한다. */
interface AttendanceEventParams {
  club_id: string;
  session_id: number;
  method: AttendanceMethod;
}

/** 내 정보 수정 이벤트 공통 파라미터. 입력값 자체는 개인정보라 보내지 않는다. */
interface ProfileEditEventParams {
  club_id: string;
  screen: ProfileEditScreen;
}
