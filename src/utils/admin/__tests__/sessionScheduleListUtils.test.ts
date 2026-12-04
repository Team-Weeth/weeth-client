import {
  formatGroupDateRange,
  formatTimeRange,
  formatSessionDate,
  formatRecurrenceCycle,
  isRepeating,
} from '@/utils/admin/sessionScheduleListUtils';
import type { AdminSessionGroup } from '@/types/admin/session';

function createGroup(overrides: Partial<AdminSessionGroup> = {}): AdminSessionGroup {
  return {
    groupId: null,
    title: '테스트 세션',
    recurrenceType: null,
    recurrenceDescription: null,
    startDate: '2026-06-01',
    endDate: null,
    completedCount: 0,
    totalCount: 1,
    status: 'SCHEDULED',
    sessions: [],
    ...overrides,
  };
}

describe('formatGroupDateRange', () => {
  it('end가 null이면 시작일만 표시한다', () => {
    expect(formatGroupDateRange('2026-06-01', null)).toBe('26.06.01');
  });

  it('end가 있으면 범위로 표시한다', () => {
    expect(formatGroupDateRange('2026-06-01', '2026-07-15')).toBe('26.06.01 ~ 07.15');
  });

  it('같은 달 내 범위를 표시한다', () => {
    expect(formatGroupDateRange('2026-11-01', '2026-11-30')).toBe('26.11.01 ~ 11.30');
  });
});

describe('formatTimeRange', () => {
  it('ISO 문자열에서 시간 범위를 추출한다', () => {
    expect(formatTimeRange('2026-06-01T10:00:00', '2026-06-01T12:30:00')).toBe('10:00 - 12:30');
  });

  it('자정 시간을 처리한다', () => {
    expect(formatTimeRange('2026-06-01T00:00:00', '2026-06-01T01:00:00')).toBe('00:00 - 01:00');
  });
});

describe('formatSessionDate', () => {
  it('날짜와 요일을 포함하여 표시한다', () => {
    // 2026-06-01 is Monday
    expect(formatSessionDate('2026-06-01T10:00:00')).toBe('26.06.01 (월)');
  });

  it('일요일을 올바르게 표시한다', () => {
    // 2026-06-07 is Sunday
    expect(formatSessionDate('2026-06-07T10:00:00')).toBe('26.06.07 (일)');
  });

  it('토요일을 올바르게 표시한다', () => {
    // 2026-06-06 is Saturday
    expect(formatSessionDate('2026-06-06T14:00:00')).toBe('26.06.06 (토)');
  });
});

describe('isRepeating', () => {
  it('recurrenceType이 null이면 false를 반환한다', () => {
    expect(isRepeating(createGroup({ recurrenceType: null }))).toBe(false);
  });

  it('recurrenceType이 NONE이면 false를 반환한다', () => {
    expect(isRepeating(createGroup({ recurrenceType: 'NONE' }))).toBe(false);
  });

  it.each(['DAILY', 'WEEKLY', 'MONTHLY'] as const)(
    'recurrenceType이 %s이면 true를 반환한다',
    (type) => {
      expect(isRepeating(createGroup({ recurrenceType: type }))).toBe(true);
    },
  );
});

describe('formatRecurrenceCycle', () => {
  const session = (start: string) => ({
    id: 1,
    cardinal: 7,
    title: '1회차',
    start,
    end: start.replace('T18', 'T20'),
    status: 'SCHEDULED' as const,
  });

  it.each([
    ['WEEKLY', '2026-09-23T18:00:00', '매주 수'],
    ['WEEKLY', '2026-06-07T18:00:00', '매주 일'],
    ['DAILY', '2026-05-10T18:00:00', '매일'],
    ['MONTHLY', '2026-05-23T18:00:00', '매월 23일'],
    ['NONE', '2026-05-23T18:00:00', '단일'],
  ] as const)('%s, 첫 회차 %s → %s', (recurrenceType, start, expected) => {
    expect(formatRecurrenceCycle(createGroup({ recurrenceType, sessions: [session(start)] }))).toBe(
      expected,
    );
  });

  it('서버 설명 문구의 시각을 쓰지 않는다', () => {
    const group = createGroup({
      recurrenceType: 'DAILY',
      recurrenceDescription: '매일 0시',
      sessions: [session('2026-05-10T18:00:00')],
    });

    expect(formatRecurrenceCycle(group)).toBe('매일');
  });

  it('회차가 없으면 그룹 시작일로 요일을 정한다', () => {
    expect(
      formatRecurrenceCycle(
        createGroup({ recurrenceType: 'WEEKLY', startDate: '2026-09-23', sessions: [] }),
      ),
    ).toBe('매주 수');
  });
});
