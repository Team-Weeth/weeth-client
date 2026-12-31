import { trackGA } from '@/lib/analytics/ga';

/** 소셜 로그인 수단 — OAuth route(kakao/apple) 단위로 구분한다. */
export type LoginMethod = 'kakao' | 'apple';

const LOGIN_METHODS: readonly LoginMethod[] = ['kakao', 'apple'];

export function isLoginMethod(value: unknown): value is LoginMethod {
  return typeof value === 'string' && (LOGIN_METHODS as readonly string[]).includes(value);
}

/** 가입 퍼널 공통 컨텍스트. 초대 플로우가 아니면 둘 다 없다. */
interface SignUpEventContext {
  intent?: string;
  clubId?: string;
}

function toSignUpParams({ intent, clubId }: SignUpEventContext) {
  return { intent: intent ?? null, club_id: clubId ?? null };
}

/** 신규 회원에게 약관 동의 모달(가입 폼)이 노출됨 */
export function trackSignUpStart(context: SignUpEventContext) {
  trackGA('sign_up_start', toSignUpParams(context));
}

/** 약관 동의 제출(가입 요청 직전) */
export function trackSignUpSubmit(context: SignUpEventContext) {
  trackGA('sign_up_submit', toSignUpParams(context));
}

/** 약관 동의 성공 = 가입 완료 (GA4 주요 이벤트) */
export function trackSignUpComplete(context: SignUpEventContext) {
  trackGA('sign_up_complete', toSignUpParams(context));
}

/** 기존 회원 로그인 성공 (GA4 주요 이벤트) */
export function trackLogin({ method }: { method: LoginMethod }) {
  trackGA('login', { method });
}

/** 동아리 생성 성공 */
export function trackClubCreate(clubId: string) {
  trackGA('club_create', { club_id: clubId });
}
