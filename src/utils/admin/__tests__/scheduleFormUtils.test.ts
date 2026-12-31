import {
  countRecurringSessions,
  createEmptyScheduleForm,
  getRecurrencePeriodError,
  resolveSessionEditContext,
} from '@/utils/admin/scheduleFormUtils';
import type { AdminSession, AdminSessionGroup, SessionRecurrenceType } from '@/types/admin/session';

function createSession(overrides: Partial<AdminSession> = {}): AdminSession {
  return {
    id: 10,
    cardinal: 7,
    title: '1회차',
    start: '2026-06-05T19:00:00',
    end: '2026-06-05T21:00:00',
    status: 'COMPLETED',
    ...overrides,
  };
}

function createGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: 1,
    title: '정기 세션',
    recurrenceType: 'WEEKLY',
    recurrenceDescription: '매주 목요일',
    startDate: '2026-06-01',
    endDate: '2026-06-30',
    completedCount: 1,
    totalCount: 4,
    status: 'OPEN',
    sessions: [
      createSession(),
      createSession({ id: 11, title: '2회차', start: '2026-06-12T19:00:00' }),
    ],
    ...overrides,
  };
}

describe('resolveSessionEditContext', () => {
  it('반복 그룹이면 첫 회차를 대상으로 하고 그룹 전체 기준으로 본다', () => {
    expect(resolveSessionEditContext(createGroup())).toEqual({
      sessionId: 10,
      isRecurring: true,
      isChildOfRecurringGroup: false,
      groupId: 1,
      recurrenceType: 'WEEKLY',
      canChangeRecurrenceType: true,
    });
  });

  it('반복 그룹의 회차면 그 회차를 대상으로 하고 부모 그룹의 id를 쓴다', () => {
    const group = createGroup();
    expect(resolveSessionEditContext(group.sessions[1], group)).toEqual({
      sessionId: 11,
      isRecurring: true,
      isChildOfRecurringGroup: true,
      groupId: 1,
      recurrenceType: 'WEEKLY',
      canChangeRecurrenceType: false,
    });
  });

  it('부모 그룹 없이 회차만 오면 단일 세션으로 본다', () => {
    expect(resolveSessionEditContext(createSession())).toEqual({
      sessionId: 10,
      isRecurring: false,
      isChildOfRecurringGroup: false,
      groupId: null,
      recurrenceType: 'NONE',
      canChangeRecurrenceType: true,
    });
  });

  it('반복 그룹의 첫 회차는 이전 회차가 없어 반복 주기를 바꿀 수 있다', () => {
    const group = createGroup();
    expect(resolveSessionEditContext(group.sessions[0], group).canChangeRecurrenceType).toBe(true);
  });

  it('회차가 없는 그룹이면 대상 세션이 없다', () => {
    expect(resolveSessionEditContext(createGroup({ sessions: [] })).sessionId).toBeNull();
  });
});

describe('getRecurrencePeriodError', () => {
  it.each<[SessionRecurrenceType, string, string, boolean]>([
    ['DAILY', '2026-12-18T22:00', '2026-12-19T02:00', false],
    ['DAILY', '2026-12-18T14:00', '2026-12-19T13:55', false],
    ['DAILY', '2026-12-18T14:00', '2026-12-19T14:00', true],
    ['WEEKLY', '2026-12-18T14:00', '2026-12-19T16:00', false],
    ['WEEKLY', '2026-12-18T14:00', '2026-12-25T13:55', false],
    ['WEEKLY', '2026-12-18T14:00', '2026-12-25T14:00', true],
    ['WEEKLY', '2026-12-18T14:00', '2027-01-15T16:00', true],
    ['MONTHLY', '2027-01-01T14:00', '2027-01-29T13:55', false],
    ['MONTHLY', '2027-01-01T14:00', '2027-01-29T14:00', true],
    ['NONE', '2026-12-18T14:00', '2027-01-15T16:00', false],
  ])('%s %s~%s: 오류 %s', (type, start, end, expected) => {
    const [startDate, startTime] = start.split('T');
    const [endDate, endTime] = end.split('T');
    const form = { ...createEmptyScheduleForm(), startDate, startTime, endDate, endTime };

    expect(getRecurrencePeriodError(form, type) !== undefined).toBe(expected);
  });
});

describe('countRecurringSessions', () => {
  it.each<[SessionRecurrenceType, string, string, number]>([
    ['DAILY', '2026-12-22', '2027-12-22', 366],
    ['DAILY', '2027-12-22', '2028-12-22', 367],
    ['DAILY', '2026-12-22', '2026-12-22', 1],
    ['WEEKLY', '2026-12-01', '2026-12-22', 4],
    ['WEEKLY', '2026-12-01', '2026-12-21', 3],
    ['MONTHLY', '2026-12-31', '2027-02-28', 3],
    ['MONTHLY', '2026-12-31', '2027-02-27', 2],
    ['MONTHLY', '2026-12-15', '2027-12-15', 13],
    ['MONTHLY', '2026-12-15', '2027-01-14', 1],
    ['WEEKLY', '2026-12-22', '2026-12-21', 0],
  ])('%s %s~%s: %i개', (type, start, end, count) => {
    expect(countRecurringSessions(start, end, type)).toBe(count);
  });
});
