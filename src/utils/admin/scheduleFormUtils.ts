import {
  RECURRENCE_PERIOD_LABEL,
  SESSION_RECURRENCE_LABEL,
} from '@/constants/admin/session.constants';
import { toDateInputValue } from '@/utils/shared/date';
import type { AdminScheduleDetail } from '@/types/admin/schedule';
import type { AdminSession, AdminSessionGroup, SessionRecurrenceType } from '@/types/admin/session';

import type { ScheduleFormState } from '../../components/admin/schedule/modal/types';

export const SCHEDULE_FIELD_LIMITS = {
  title: 30,
  location: 30,
  content: 500,
} as const;

export function isScheduleTitleValid(title: string): boolean {
  return title.trim().length > 0 && title.length <= SCHEDULE_FIELD_LIMITS.title;
}

export function isScheduleLocationValid(location: string): boolean {
  return location.length <= SCHEDULE_FIELD_LIMITS.location;
}

export function isScheduleContentValid(content: string): boolean {
  return content.length <= SCHEDULE_FIELD_LIMITS.content;
}

export function isSessionGroup(
  target: AdminSession | AdminSessionGroup,
): target is AdminSessionGroup {
  return 'groupId' in target;
}

export interface SessionEditContext {
  /** PATCH·DELETE 대상 세션. 그룹이면 첫 회차, 회차가 없으면 null */
  sessionId: number | null;
  isRecurring: boolean;
  /** 반복 그룹의 자식 회차를 수정 중인지 (삭제·저장 범위 문구가 달라진다) */
  isChildOfRecurringGroup: boolean;
  /** 반복 그룹 전체 삭제에 쓰는 그룹 id */
  groupId: number | null;
  /** 현재 반복 주기. 단일 세션이면 NONE */
  recurrenceType: SessionRecurrenceType;
  /** 반복 주기 변경 가능 여부. 이전 회차가 있는 반복 정기모임은 첫 회차에서만 변경 가능(서버 20315) */
  canChangeRecurrenceType: boolean;
}

/** 수정 대상(그룹·회차)과 부모 그룹으로 세션 수정에 필요한 값을 정한다. PC 모달과 모바일 페이지가 함께 쓴다. */
export function resolveSessionEditContext(
  target: AdminSession | AdminSessionGroup,
  parentGroup?: AdminSessionGroup,
): SessionEditContext {
  const group = isSessionGroup(target) ? target : parentGroup;
  const isChildOfRecurringGroup = !isSessionGroup(target) && parentGroup !== undefined;
  const hasPreviousRounds =
    !isSessionGroup(target) && (parentGroup?.sessions.some((s) => s.start < target.start) ?? false);
  return {
    sessionId: isSessionGroup(target) ? (target.sessions[0]?.id ?? null) : target.id,
    isRecurring: isSessionGroup(target) || isChildOfRecurringGroup,
    isChildOfRecurringGroup,
    groupId: group?.groupId ?? null,
    recurrenceType: group?.recurrenceType ?? 'NONE',
    canChangeRecurrenceType: !hasPreviousRounds,
  };
}

/** 생성 폼의 초기값. 여는 시점의 오늘 하루(00:00~23:55) */
export function createEmptyScheduleForm(): ScheduleFormState {
  const today = toDateInputValue();
  return {
    title: '',
    startDate: today,
    startTime: '00:00',
    endDate: today,
    endTime: '23:55',
    location: '',
    content: '',
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 매월은 어느 달에도 겹치지 않도록 가장 짧은 달 기준 */
const RECURRENCE_PERIOD_DAYS: Record<Exclude<SessionRecurrenceType, 'NONE'>, number> = {
  DAILY: 1,
  WEEKLY: 7,
  MONTHLY: 28,
};

/**
 * 한 회차의 기간이 반복 주기 이상일 때의 오류 문구. 저장할 수 있으면 undefined.
 * 서버는 시작~종료 기간을 회차마다 그대로 적용하므로, 종료 일자에 반복이 끝나는 날을 넣으면 지난 회차가 계속 진행 중으로 남음
 */
export function getRecurrencePeriodError(
  form: ScheduleFormState,
  recurrenceType: SessionRecurrenceType,
): string | undefined {
  if (recurrenceType === 'NONE') return undefined;
  const duration =
    Date.parse(`${form.endDate}T${form.endTime}:00Z`) -
    Date.parse(`${form.startDate}T${form.startTime}:00Z`);
  if (duration < RECURRENCE_PERIOD_DAYS[recurrenceType] * DAY_MS) return undefined;
  // TODO: [디자인] 오류 문구 확정 필요 (WTH-142)
  return `${SESSION_RECURRENCE_LABEL[recurrenceType]} 반복하려면 시작부터 종료까지 ${RECURRENCE_PERIOD_LABEL[recurrenceType]}보다 짧아야 합니다.`;
}

/** 반복 설정으로 생성될 세션 수. 시작 일자부터 반복 종료일 당일까지 서버와 같은 기준으로 계산 */
export function countRecurringSessions(
  startDate: string,
  recurrenceEndDate: string,
  recurrenceType: SessionRecurrenceType,
): number {
  if (!startDate || !recurrenceEndDate || recurrenceEndDate < startDate) return 0;
  if (recurrenceType === 'NONE') return 1;

  const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = recurrenceEndDate.split('-').map(Number);

  if (recurrenceType === 'MONTHLY') {
    const months = (endYear - startYear) * 12 + (endMonth - startMonth);
    // 해당 날짜가 없는 달은 말일에 생성
    const lastDayOfEndMonth = new Date(endYear, endMonth, 0).getDate();
    return months + (Math.min(startDay, lastDayOfEndMonth) <= endDay ? 1 : 0);
  }

  const days =
    (Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(startYear, startMonth - 1, startDay)) /
    DAY_MS;
  return Math.floor(days / (recurrenceType === 'WEEKLY' ? 7 : 1)) + 1;
}

// TODO: [API] 없는 날짜를 건너뛰는 동작과 '매월 마지막 날' 옵션이 서버에 추가되면 문구 변경 (WTH-128)
/** 매월 반복 시작일이 29~31일일 때의 안내. 서버는 해당 날짜가 없는 달의 회차를 말일로 당겨 생성 */
export function getMonthlyRecurrenceNotice(startDate: string): string | null {
  const day = Number(startDate.slice(8, 10));
  return day > 28 ? `${day}일이 없는 달에는 그 달의 마지막 날에 세션이 생성돼요.` : null;
}

export function toInitialScheduleForm(detail: AdminScheduleDetail): ScheduleFormState {
  return {
    title: detail.title,
    startDate: detail.start.slice(0, 10),
    startTime: detail.start.slice(11, 16),
    endDate: detail.end.slice(0, 10),
    endTime: detail.end.slice(11, 16),
    location: detail.location ?? '',
    content: detail.description ?? '',
  };
}

export function isFormChanged(a: ScheduleFormState, b: ScheduleFormState): boolean {
  return (Object.keys(a) as (keyof ScheduleFormState)[]).some((key) => a[key] !== b[key]);
}
