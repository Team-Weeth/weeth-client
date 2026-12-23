import {
  filterUpcomingSchedules,
  matchesScheduleQuery,
  formatShortYearMonth,
  parseYearMonthParams,
  toMonthlyCalendarSchedules,
} from '@/utils/admin/scheduleUtils';
import type { Schedule } from '@/types/admin/schedule';

describe('matchesScheduleQuery', () => {
  const schedule = { title: '주간 회의', location: '공학관 101호' };

  it.each([
    ['제목 일부', '회의', true],
    ['장소 일부', '공학관', true],
    ['대소문자·앞뒤 공백 무시', '  주간  ', true],
    ['받침이 빠진 제목', '주가', true],
    ['받침이 빠진 장소', '공하', true],
    ['일치 없음', '세미나', false],
    ['빈 검색어', '   ', true],
  ])('%s → %s', (_, query, expected) => {
    expect(matchesScheduleQuery(schedule, query)).toBe(expected);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
  ])('장소가 %s여도 제목으로 검색된다', (_, location) => {
    expect(matchesScheduleQuery({ title: '엠티', location }, '엠티')).toBe(true);
    expect(matchesScheduleQuery({ title: '엠티', location }, '공학관')).toBe(false);
  });
});

describe('parseYearMonthParams', () => {
  it.each([
    ['year=2026&month=1', { year: 2026, month: 1 }],
    ['year=2026&month=12', { year: 2026, month: 12 }],
    ['tab=SESSION&year=2026&month=06', { year: 2026, month: 6 }],
  ])('%s의 연·월을 반환한다', (query, expected) => {
    expect(parseYearMonthParams(new URLSearchParams(query))).toEqual(expected);
  });

  it.each([
    '',
    'year=2026',
    'month=6',
    'year=2026&month=0',
    'year=2026&month=13',
    'year=2026&month=-1',
    'year=2026&month=1.5',
    'year=2026&month=abc',
    'year=abc&month=12',
    'year=0&month=12',
    'year=99999&month=12',
  ])('"%s"이면 undefined를 반환한다', (query) => {
    expect(parseYearMonthParams(new URLSearchParams(query))).toBeUndefined();
  });
});

describe('toMonthlyCalendarSchedules', () => {
  function createSchedule(overrides: Partial<Schedule> = {}): Schedule {
    return {
      id: 1,
      title: '정기 모임',
      type: 'SESSION',
      start: '2026-11-11T18:00:00',
      end: '2026-12-16T20:00:00',
      location: '',
      cardinal: 13,
      ...overrides,
    };
  }

  it('종료일이 몇 주 뒤로 저장된 매주 회차를 달력의 시작일(수요일)에만 배치한다', () => {
    const rounds = [
      createSchedule({ id: 81, start: '2026-10-14T18:00:00', end: '2026-11-18T20:00:00' }),
      createSchedule({ id: 84, start: '2026-11-04T18:00:00', end: '2026-12-09T20:00:00' }),
      createSchedule({ id: 85, start: '2026-11-11T18:00:00', end: '2026-12-16T20:00:00' }),
      createSchedule({ id: 86, start: '2026-11-18T18:00:00', end: '2026-12-23T20:00:00' }),
      createSchedule({ id: 87, start: '2026-11-25T18:00:00', end: '2026-12-30T20:00:00' }),
    ];

    const days = toMonthlyCalendarSchedules(rounds, 2026, 11).map(({ start, end }) => [
      start.slice(0, 10),
      end.slice(0, 10),
    ]);

    expect(days).toEqual([
      ['2026-11-04', '2026-11-04'],
      ['2026-11-11', '2026-11-11'],
      ['2026-11-18', '2026-11-18'],
      ['2026-11-25', '2026-11-25'],
    ]);
  });

  it('앞쪽 회색 칸(그리드 첫 칸 이후)에 시작한 회차는 남기고, 그 이전 회차는 뺀다', () => {
    // 2026년 12월 그리드의 첫 칸은 11/29(일)
    const rounds = [
      createSchedule({ id: 1, start: '2026-11-25T18:00:00', end: '2026-12-30T20:00:00' }),
      createSchedule({ id: 2, start: '2026-11-29T18:00:00', end: '2027-01-03T20:00:00' }),
    ];

    expect(toMonthlyCalendarSchedules(rounds, 2026, 12).map((s) => s.id)).toEqual([2]);
  });

  it('UTC 회차는 KST 시작일이 그리드 안이면 남긴다', () => {
    const rounds = [
      createSchedule({ id: 1, start: '2026-11-28T14:00:00Z', end: '2026-11-28T14:30:00Z' }),
      createSchedule({ id: 2, start: '2026-11-28T16:00:00Z', end: '2026-11-28T18:00:00Z' }),
    ];

    expect(toMonthlyCalendarSchedules(rounds, 2026, 12).map((s) => s.id)).toEqual([2]);
  });

  it('일반 일정은 이전 달에 시작했어도 기간 그대로 둔다', () => {
    const event = createSchedule({ type: 'EVENT', start: '2026-10-30T00:00:00' });

    expect(toMonthlyCalendarSchedules([event], 2026, 11)).toEqual([event]);
  });

  it.each([
    ['종료 시각은 유지한다', '2026-12-16T20:00:00', '2026-11-11T20:00:00'],
    ['자정을 넘기면 시작일의 끝으로 맞춘다', '2026-11-12T02:00:00', '2026-11-11T23:59:59'],
  ])('정기모임의 종료일을 시작일로 맞추고 %s', (_, end, expected) => {
    const [result] = toMonthlyCalendarSchedules([createSchedule({ end })], 2026, 11);

    expect(result.end).toBe(expected);
  });
});

describe('filterUpcomingSchedules', () => {
  const now = new Date('2026-12-11T13:00:00+09:00');
  const base = { title: '', location: '', cardinal: 13 };

  it('끝난 일정과, 종료일이 몇 주 뒤로 저장된 지난 회차를 뺀다', () => {
    const schedules: Schedule[] = [
      { ...base, id: 1, type: 'SESSION', start: '2026-11-11T18:00:00', end: '2026-12-16T20:00:00' },
      { ...base, id: 2, type: 'EVENT', start: '2026-12-11T10:00:00', end: '2026-12-11T12:00:00' },
      { ...base, id: 3, type: 'EVENT', start: '2026-12-10T10:00:00', end: '2026-12-12T12:00:00' },
      { ...base, id: 4, type: 'SESSION', start: '2026-12-16T18:00:00', end: '2027-01-20T20:00:00' },
    ];

    expect(filterUpcomingSchedules(schedules, now).map((s) => s.id)).toEqual([3, 4]);
  });

  it('오프셋이 있는 종료 시각도 같은 기준으로 판정한다', () => {
    const schedules: Schedule[] = [
      { ...base, id: 1, type: 'EVENT', start: '2026-12-11T01:00:00Z', end: '2026-12-11T03:00:00Z' },
      { ...base, id: 2, type: 'EVENT', start: '2026-12-11T01:00:00Z', end: '2026-12-11T05:00:00Z' },
    ];

    expect(filterUpcomingSchedules(schedules, now).map((s) => s.id)).toEqual([2]);
  });
});

describe('formatShortYearMonth', () => {
  it.each([
    [2026, 6, '26년 6월'],
    [2026, 12, '26년 12월'],
    [2030, 1, '30년 1월'],
  ])('%i년 %i월 → %s', (year, month, expected) => {
    expect(formatShortYearMonth(year, month)).toBe(expected);
  });
});
