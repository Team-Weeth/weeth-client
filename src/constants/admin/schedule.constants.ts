import type { ScheduleType } from '@/types/admin/schedule';

export const SCHEDULE_TYPE_LABEL: Record<ScheduleType, string> = {
  SESSION: '세션',
  EVENT: '일반 일정',
};

/** 일정 관리 달력·다가오는 일정과 일정 모아보기에서 검색 결과가 없을 때의 안내 */
export const NO_SEARCH_RESULT_MESSAGE = '검색 결과가 없어요';

/** 기수가 하나도 없어 일정·세션을 저장할 수 없을 때의 안내 */
export const NO_CARDINAL_MESSAGE =
  '등록된 기수가 없어 저장할 수 없습니다. 기수를 먼저 추가해 주세요.';

/** 반복 일정의 종료 일자가 서버의 최대 반복 기간(1년)을 넘을 때의 안내 */
export const RECURRENCE_PERIOD_MESSAGE =
  '반복하려면 종료 일자가 시작 일자로부터 1년 이내여야 합니다.';

/** 세션 생성 응답이 제한 시간을 넘었을 때의 안내. 서버는 계속 저장 중일 수 있어 바로 다시 저장하면 중복 생성 */
export const SESSION_CREATE_TIMEOUT_MESSAGE =
  '저장이 오래 걸리고 있어요. 다시 저장하기 전에 세션이 생성되었는지 확인해 주세요.';

/** 일반 일정 생성의 시간 초과 안내. 이유는 `SESSION_CREATE_TIMEOUT_MESSAGE`와 같음 */
export const EVENT_CREATE_TIMEOUT_MESSAGE =
  '저장이 오래 걸리고 있어요. 다시 저장하기 전에 일정이 생성되었는지 확인해 주세요.';

/**
 * 일정 조회 실패를 빨리 안내하기 위한 쿼리 옵션. 기본값이면 오프라인에서는 요청이 보류되어 빈 화면이 되고,
 * 서버 오류에서는 3번 재시도하는 동안 스켈레톤이 오래 남음. 'always'는 재연결 시 재조회를 끄므로 따로 유지
 */
export const SCHEDULE_QUERY_FAILURE_OPTIONS = {
  networkMode: 'always',
  retry: 1,
  refetchOnReconnect: true,
} as const;

/** 일정 관리 화면 '다가오는 일정'에 표시할 최대 개수 */
export const MAX_UPCOMING_SCHEDULES = 2;

export const SCHEDULE_ERROR_MESSAGE: Record<number, string> = {
  20800: '존재하지 않는 일정입니다.',
  20307: '반복 종료 일자는 시작 일자로부터 1년까지 설정할 수 있어요.',
  20304: '존재하지 않는 세션 그룹입니다.',
  20305: '이미 종료된 세션이 수정 범위에 포함되어 있어요.',
  20308: '종료 시간은 시작 시간 이후여야 해요.',
  20309: '조회 기간을 다시 확인해 주세요.',
  20310: '출석이 진행 중인 세션은 삭제하거나 반복 설정을 바꿀 수 없어요.',
  20311: '출석이 처리된 세션이 있어 기수를 변경할 수 없어요.',
  20312: '반복 설정은 이후 모든 세션 일정에 대해서만 변경할 수 있어요.',
  20313: '반복 종료일을 정하려면 반복 주기도 함께 선택해 주세요.',
  20314: '출석이 처리된 세션은 반복 여부나 주기를 변경할 수 없어요.',
  20315: '첫 회차에서만 반복 주기를 변경할 수 있어요.',
  // 화면을 켜 둔 사이 권한이 해제되거나 동아리에서 제외된 경우
  21103: '동아리 멤버가 아니어서 처리할 수 없어요.',
  21104: '관리자 권한이 없어 처리할 수 없어요.',
  21106: '비활성 멤버는 처리할 수 없어요.',
};

/** 출석 진행 중인 정기모임 삭제 거부 (force로도 우회 불가). 토스트 대신 삭제 불가 안내 다이얼로그로 처리 */
export const SESSION_IN_PROGRESS_DELETE_CODE = 20310;

/**
 * 세션 수정/삭제 시 CLOSED 세션이 범위에 포함되어 force=true 재요청이 필요할 때
 * 백엔드가 반환하는 에러 코드. 토스트 대신 호출자 UI(force-confirm 다이얼로그)에서 처리.
 */
export const SESSION_UPDATE_FORCE_REQUIRED_CODE = 20305;
export const SESSION_DELETE_FORCE_REQUIRED_CODE = 20306;
export const SESSION_FORCE_REQUIRED_CODES = [
  SESSION_UPDATE_FORCE_REQUIRED_CODE,
  SESSION_DELETE_FORCE_REQUIRED_CODE,
] as const;

/** 일정·세션 생성과 수정 요청의 공통 키. 저장 중 폼 전환을 미루는 판정에 쓰므로 삭제에는 붙이지 않음 */
export const SCHEDULE_SAVE_MUTATION_KEY = ['admin', 'schedule', 'save'] as const;
