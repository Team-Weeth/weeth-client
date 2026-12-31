import {
  buildCalendarCells,
  buildScheduleMap,
  isScheduleOnDate,
  layoutWeekSegments,
  toDisplayEndDateStr,
  toSameDaySession,
} from '@/utils/shared/calendar';
import type { ScheduleDetail } from '@/types/calendar';

function createSchedule(start: string, end: string, id = 1): ScheduleDetail {
  return { id, title: '기간 일정', type: 'EVENT', start, end } as ScheduleDetail;
}

// 2026년 12월 뷰의 row번째 주 (row=1: 12/6(일) ~ 12/12(토))
function getWeekCells(row: number) {
  return buildCalendarCells(2026, 12).slice(row * 7, row * 7 + 7);
}

describe('isScheduleOnDate', () => {
  const schedule = createSchedule('2026-12-04T10:00:00', '2026-12-06T18:00:00');

  it.each(['2026-12-04', '2026-12-05', '2026-12-06'])('기간 내 날짜 %s에 포함된다', (date) => {
    expect(isScheduleOnDate(schedule, date)).toBe(true);
  });

  it.each(['2026-12-03', '2026-12-07'])('기간 밖 날짜 %s에는 포함되지 않는다', (date) => {
    expect(isScheduleOnDate(schedule, date)).toBe(false);
  });
});

describe('일정 시각의 날짜 판정', () => {
  it.each([
    ['오프셋 없는 값은 KST 벽시계 날짜 그대로', '2026-09-14T19:00:00', '2026-09-14'],
    ['소수 초가 있어도 오프셋이 없으면 그대로', '2026-09-14T23:30:00.123', '2026-09-14'],
    ['Z는 KST로 변환', '2026-09-14T19:00:00Z', '2026-09-15'],
    ['+09:00은 같은 날', '2026-09-14T19:00:00+09:00', '2026-09-14'],
    ['다른 오프셋은 KST로 변환', '2026-09-14T19:00:00-05:00', '2026-09-15'],
    ['날짜만 있는 값은 그대로', '2026-09-14', '2026-09-14'],
  ])('%s', (_, value, expected) => {
    const map = buildScheduleMap([createSchedule(value, value)], buildCalendarCells(2026, 9));
    expect([...map.keys()]).toEqual([expected]);
  });
});

describe('toSameDaySession', () => {
  it.each([
    [
      'UTC 시각이 KST로 다음 날이면 그 하루',
      '2026-09-14T23:00:00Z',
      '2026-09-15T01:00:00Z',
      '2026-09-15',
    ],
    ['종료일이 몇 주 뒤인 UTC 회차', '2026-09-14T23:00:00Z', '2026-10-06T01:00:00Z', '2026-09-15'],
    ['KST 자정을 넘기는 UTC 회차', '2026-09-14T14:00:00Z', '2026-09-14T16:00:00Z', '2026-09-14'],
    ['오프셋 없는 회차', '2026-09-14T19:00:00', '2026-10-05T21:00:00', '2026-09-14'],
  ])('%s에만 표시한다', (_, start, end, expected) => {
    const session = toSameDaySession({ ...createSchedule(start, end), type: 'SESSION' as const });
    const map = buildScheduleMap([session], buildCalendarCells(2026, 9));

    expect([...map.keys()]).toEqual([expected]);
    expect(new Date(session.end).getTime()).toBeGreaterThan(new Date(session.start).getTime());
  });
});

describe('buildScheduleMap', () => {
  it('기간 일정을 시작일부터 종료일까지 모든 날짜에 배치한다', () => {
    const map = buildScheduleMap(
      [createSchedule('2026-12-04T10:00:00', '2026-12-06T18:00:00')],
      buildCalendarCells(2026, 12),
    );
    expect([...map.keys()]).toEqual(['2026-12-04', '2026-12-05', '2026-12-06']);
  });

  it.each([
    [2027, 1, ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']],
    // 2027년 2월 뷰의 첫 칸은 1/31이므로 그 이전 날짜는 제외
    [2027, 2, ['2027-01-31', '2027-02-01', '2027-02-02']],
  ])('월을 넘기는 일정을 %i년 %i월 뷰에서 이어서 배치한다', (year, month, expected) => {
    const map = buildScheduleMap(
      [createSchedule('2027-01-30T09:00:00', '2027-02-02T18:00:00')],
      buildCalendarCells(year, month),
    );
    expect([...map.keys()]).toEqual(expected);
  });
});

describe('layoutWeekSegments', () => {
  it('주 안의 기간 일정을 하나의 막대로 만든다', () => {
    const [segment] = layoutWeekSegments(
      [createSchedule('2026-12-07T10:00:00', '2026-12-09T18:00:00')],
      getWeekCells(1),
    );
    expect(segment).toMatchObject({ startCol: 1, span: 3, lane: 0, isStart: true, isEnd: true });
  });

  it('주를 넘기는 일정은 주마다 잘라 이어지는 쪽을 표시한다', () => {
    const schedule = createSchedule('2026-12-11T10:00:00', '2026-12-14T18:00:00');
    expect(layoutWeekSegments([schedule], getWeekCells(1))[0]).toMatchObject({
      startCol: 5,
      span: 2,
      isStart: true,
      isEnd: false,
    });
    expect(layoutWeekSegments([schedule], getWeekCells(2))[0]).toMatchObject({
      startCol: 0,
      span: 2,
      isStart: false,
      isEnd: true,
    });
  });

  it('겹치는 일정은 다른 줄에, 겹치지 않는 일정은 같은 줄에 배치한다', () => {
    const segments = layoutWeekSegments(
      [
        createSchedule('2026-12-07T10:00:00', '2026-12-09T18:00:00', 1),
        createSchedule('2026-12-08T10:00:00', '2026-12-08T12:00:00', 2),
        createSchedule('2026-12-10T10:00:00', '2026-12-10T12:00:00', 3),
      ],
      getWeekCells(1),
    );
    const laneById = Object.fromEntries(segments.map((s) => [s.schedule.id, s.lane]));
    expect(laneById).toEqual({ 1: 0, 2: 1, 3: 0 });
  });

  it('주와 겹치지 않는 일정은 제외한다', () => {
    expect(
      layoutWeekSegments(
        [createSchedule('2026-12-20T10:00:00', '2026-12-21T18:00:00')],
        getWeekCells(1),
      ),
    ).toEqual([]);
  });
});

describe('toSameDaySession', () => {
  it.each([
    [
      '종료일이 몇 주 뒤로 저장된 회차는 시작일 종료 시각으로 맞춘다',
      '2026-12-17T21:00:00',
      '2026-12-03T21:00:00',
    ],
    ['자정을 넘기면 시작일의 끝으로 맞춘다', '2026-12-04T02:00:00', '2026-12-03T23:59:59'],
  ])('정기모임: %s', (_, end, expected) => {
    expect(toSameDaySession({ type: 'SESSION', start: '2026-12-03T19:00:00', end }).end).toBe(
      expected,
    );
  });

  it('일반 일정은 기간을 그대로 둔다', () => {
    const event = { type: 'EVENT', start: '2026-12-04T10:00:00', end: '2026-12-06T18:00:00' };
    expect(toSameDaySession(event)).toBe(event);
  });
});

describe('자정에 끝나는 일정', () => {
  const schedule = createSchedule('2026-12-07T10:00:00', '2026-12-09T00:00:00');

  it('날짜 목록·점·막대 모두 전날까지만 표시한다', () => {
    expect(isScheduleOnDate(schedule, '2026-12-08')).toBe(true);
    expect(isScheduleOnDate(schedule, '2026-12-09')).toBe(false);
    expect([...buildScheduleMap([schedule], buildCalendarCells(2026, 12)).keys()]).toEqual([
      '2026-12-07',
      '2026-12-08',
    ]);
    expect(layoutWeekSegments([schedule], getWeekCells(1))[0]).toMatchObject({ span: 2 });
  });

  it.each([
    ['달·연도 경계', '2026-12-30T10:00:00', '2027-01-01T00:00:00', '2026-12-31'],
    ['KST로 자정인 UTC 값', '2026-12-07T01:00:00Z', '2026-12-08T15:00:00Z', '2026-12-08'],
    ['00:05 종료는 그날까지', '2026-12-07T10:00:00', '2026-12-08T00:05:00', '2026-12-08'],
    ['시작과 종료가 같은 자정', '2026-12-07T00:00:00', '2026-12-07T00:00:00', '2026-12-07'],
  ])('%s', (_, start, end, expected) => {
    expect(toDisplayEndDateStr({ start, end })).toBe(expected);
  });
});
