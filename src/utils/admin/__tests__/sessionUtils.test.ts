import { toSessionStatus } from '@/utils/admin/sessionUtils';

describe('toSessionStatus', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 28, 15, 0)); // 2026-11-28 15:00
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    [
      'CLOSED면 날짜와 관계없이 완료다',
      'CLOSED',
      '2026-11-28T19:00:00',
      '2026-11-28T21:00:00',
      'COMPLETED',
    ],
    [
      'OPEN이고 오늘이 기간 안이면 진행 중이다',
      'OPEN',
      '2026-11-28T19:00:00',
      '2026-11-28T21:00:00',
      'OPEN',
    ],
    [
      'OPEN이고 시작일 전이면 예정이다',
      'OPEN',
      '2026-11-29T19:00:00',
      '2026-11-29T21:00:00',
      'SCHEDULED',
    ],
    [
      'OPEN이어도 종료일이 지났으면 완료로 본다',
      'OPEN',
      '2026-11-27T19:00:00',
      '2026-11-27T21:00:00',
      'COMPLETED',
    ],
    [
      '상태가 없으면 날짜로 판정한다',
      null,
      '2026-11-29T19:00:00',
      '2026-11-29T21:00:00',
      'SCHEDULED',
    ],
  ] as const)('%s', (_, sessionStatus, start, end, expected) => {
    expect(toSessionStatus(sessionStatus, start, end)).toBe(expected);
  });
});
