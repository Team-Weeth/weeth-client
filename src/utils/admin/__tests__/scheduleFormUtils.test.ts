import { resolveSessionEditContext } from '@/utils/admin/scheduleFormUtils';
import type { AdminSession, AdminSessionGroup } from '@/types/admin/session';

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

  it('반복 그룹의 회차면 그 회차를 대상으로 하고 부모 그룹의 반복 유형을 쓴다', () => {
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

  it('반복 유형이 null인 그룹은 반복 안 함으로 본다', () => {
    expect(resolveSessionEditContext(createGroup({ recurrenceType: null })).recurrenceType).toBe(
      'NONE',
    );
  });
});
