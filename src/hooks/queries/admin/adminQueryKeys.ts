import type { TransactionsParams } from '@/types/admin/dues';
import type { ScheduleType } from '@/types/admin/schedule';

export const adminQueryKeys = {
  all: ['admin'] as const,

  club: (clubId: string | null) => ['admin', 'club', clubId] as const,

  members: (clubId: string | null) => ['admin', 'members', clubId] as const,

  // 포지션 옵션 — 동아리 단위 전체 목록
  positions: (clubId: string | null) => ['admin', 'positions', clubId] as const,

  boards: (clubId: string | null) => ['admin', 'boards', clubId] as const,

  // 페널티 — 기수별 멤버 목록, 멤버 단건 상세
  penalties: (clubId: string | null) => ['admin', 'penalties', clubId] as const,
  penaltyMembers: (
    clubId: string | null,
    cardinalNumber: number | null,
    params?: { keyword: string; sort: string; page: number },
  ) => ['admin', 'penalties', clubId, 'members', cardinalNumber, params] as const,
  memberPenaltyDetail: (clubId: string | null, clubMemberId: number | null) =>
    ['admin', 'penalties', clubId, 'detail', clubMemberId] as const,

  // 월간 일정 — 세션/이벤트 뮤테이션이 schedules prefix로 prefix invalidate
  schedules: (clubId: string | null) => ['admin', 'schedules', clubId] as const,
  monthlySchedule: (clubId: string | null, year: number, month: number, cardinal?: number) =>
    ['admin', 'schedules', clubId, year, month, cardinal ?? null] as const,
  // 달력 그리드용 일정 — 앞뒤 회색 칸까지 조회하므로 월간 일정과 캐시 분리
  calendarSchedule: (clubId: string | null, year: number, month: number, cardinal?: number) =>
    ['admin', 'schedules', clubId, 'calendar', year, month, cardinal ?? null] as const,
  // 다가오는 일정 — 달력에서 보는 달과 무관하게 기준일부터 조회
  upcomingSchedules: (clubId: string | null, date: string, cardinal?: number) =>
    ['admin', 'schedules', clubId, 'upcoming', date, cardinal ?? null] as const,
  // 일정 상세 — schedules prefix 아래에 두어 일정·세션 뮤테이션의 schedules invalidate에 함께 포함
  scheduleDetails: (clubId: string | null) => ['admin', 'schedules', clubId, 'detail'] as const,
  scheduleDetail: (clubId: string | null, type: ScheduleType, id: number | null) =>
    ['admin', 'schedules', clubId, 'detail', type, id] as const,
  // 수정 폼 초기값 — 상세 화면의 캐시를 재사용하지 않도록 키 분리
  scheduleEditDetail: (clubId: string | null, type: ScheduleType, id: number) =>
    ['admin', 'schedules', clubId, 'detail', type, id, 'edit'] as const,

  // 세션 — 출석/일정 모두 같은 엔드포인트를 공유하므로 단일 prefix
  sessions: (clubId: string | null) => ['admin', 'sessions', clubId] as const,
  sessionsByCardinal: (clubId: string | null, cardinal: number | null) =>
    ['admin', 'sessions', clubId, cardinal] as const,
  monthlySession: (clubId: string | null, year: number, month: number, cardinal?: number) =>
    ['admin', 'sessions', clubId, year, month, cardinal ?? null] as const,

  // 출석 상세
  attendance: (clubId: string | null, sessionId: number | null) =>
    ['admin', 'attendance', clubId, sessionId] as const,

  // 회비 거래내역 — 필터/정렬/페이지 파라미터별로 캐시 분리
  duesTransactions: (
    clubId: string | null,
    accountId: number | null,
    params?: TransactionsParams,
  ) => ['admin', 'dues', 'transactions', clubId, accountId, params] as const,

  // 회비 거래내역 상세 — accountId + transactionId 단위로 스코프
  duesTransaction: (
    clubId: string | null,
    accountId: number | null,
    transactionId: number | null,
  ) => ['admin', 'dues', 'transaction', clubId, accountId, transactionId] as const,

  // 회비 대시보드 — 기수 번호(cardinalNumber) 단위로 스코프
  duesDashboard: (clubId: string, cardinalNumber: number | null) =>
    ['admin', 'dues', 'dashboard', clubId, cardinalNumber] as const,

  // 회비 등록(온보딩) — accountId 단위로 스코프
  duesRegistrationStatus: (clubId: string, accountId: number | null) =>
    ['admin', 'dues', 'registrationStatus', clubId, accountId] as const,
  duesPaymentTargets: (clubId: string, accountId: number | null) =>
    ['admin', 'dues', 'paymentTargets', clubId, accountId] as const,
  duesCarryOverSource: (clubId: string, accountId: number | null) =>
    ['admin', 'dues', 'carryOverSource', clubId, accountId] as const,
} as const;
