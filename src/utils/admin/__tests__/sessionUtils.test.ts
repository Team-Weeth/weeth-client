import {
  deriveSessionGroupStatus,
  deriveSessionStatus,
  toSessionStatus,
} from '@/utils/admin/sessionUtils';
import type { AdminSession } from '@/types/admin/session';

const setNow = (kst: string) => jest.setSystemTime(new Date(`${kst}+09:00`));

function createSession(start: string, end: string): AdminSession {
  return { id: 1, cardinal: 7, title: '정기 모임', start, end, status: 'OPEN' };
}

describe('세션 상태', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  describe('deriveSessionStatus', () => {
    it.each([
      ['당일이어도 시작 전이면 예정', '2026-11-28T18:59:59', 'SCHEDULED'],
      ['시작 시각부터 진행 중', '2026-11-28T19:00:00', 'OPEN'],
      ['종료 직전까지 진행 중', '2026-11-28T20:59:59', 'OPEN'],
      ['종료 시각부터 종료', '2026-11-28T21:00:00', 'COMPLETED'],
    ])('%s', (_, now, expected) => {
      setNow(now);
      expect(deriveSessionStatus('OPEN', '2026-11-28T19:00:00', '2026-11-28T21:00:00', false)).toBe(
        expected,
      );
    });

    it.each([
      ['2026-11-29T00:30:00', 'OPEN', true],
      ['2026-11-29T01:00:00', 'COMPLETED', true],
      ['2026-11-29T00:30:00', 'OPEN', false],
      ['2026-11-29T01:00:00', 'COMPLETED', false],
    ])('자정을 넘기는 세션은 %s에 %s다 (반복: %s)', (now, expected, isRecurring) => {
      setNow(now);
      expect(
        deriveSessionStatus('OPEN', '2026-11-28T22:00:00', '2026-11-29T01:00:00', isRecurring),
      ).toBe(expected);
    });

    it.each([
      ['2026-11-29T12:00:00', 'OPEN'],
      ['2026-11-30T21:00:00', 'COMPLETED'],
    ])('여러 날 진행하는 단일 세션은 %s에 %s다', (now, expected) => {
      setNow(now);
      expect(deriveSessionStatus('OPEN', '2026-11-28T19:00:00', '2026-11-30T21:00:00', false)).toBe(
        expected,
      );
    });

    it('종료일이 몇 주 뒤로 저장된 회차도 당일 종료 시각에 끝난다', () => {
      setNow('2026-11-28T21:00:00');
      expect(deriveSessionStatus('OPEN', '2026-11-28T19:00:00', '2026-12-19T21:00:00', true)).toBe(
        'COMPLETED',
      );
    });

    it.each(['COMPLETED', 'CANCELED'] as const)('서버의 %s 상태는 유지한다', (status) => {
      setNow('2026-11-28T10:00:00');
      expect(deriveSessionStatus(status, '2026-11-28T19:00:00', '2026-11-28T21:00:00', false)).toBe(
        status,
      );
    });
  });

  describe('deriveSessionGroupStatus', () => {
    const group = {
      groupId: 1,
      status: 'OPEN' as const,
      startDate: '2026-11-21',
      endDate: '2026-11-30',
      sessions: [
        createSession('2026-11-21T19:00:00', '2026-11-21T21:00:00'),
        createSession('2026-11-28T19:00:00', '2026-11-28T21:00:00'),
      ],
    };

    it.each([
      ['첫 회차 시작 전', '2026-11-21T18:00:00', 'SCHEDULED'],
      ['회차 사이', '2026-11-25T12:00:00', 'OPEN'],
      ['마지막 회차 종료 후', '2026-11-28T21:00:00', 'COMPLETED'],
    ])('%s에는 %s 기준 %s다', (_, now, expected) => {
      setNow(now);
      expect(deriveSessionGroupStatus(group)).toBe(expected);
    });

    it('여러 날 진행하는 단일 세션은 저장된 종료 일시까지 진행 중이다', () => {
      const single = {
        ...group,
        groupId: null,
        sessions: [createSession('2026-11-28T19:00:00', '2026-11-30T21:00:00')],
      };

      setNow('2026-11-29T12:00:00');
      expect(deriveSessionGroupStatus(single)).toBe('OPEN');
      setNow('2026-11-30T21:00:00');
      expect(deriveSessionGroupStatus(single)).toBe('COMPLETED');
    });

    it('회차가 없으면 기간으로 판정한다', () => {
      setNow('2026-11-25T12:00:00');
      expect(deriveSessionGroupStatus({ ...group, sessions: [] })).toBe('OPEN');
    });
  });

  describe('toSessionStatus', () => {
    it.each([
      ['CLOSED면 시각과 관계없이 완료다', 'CLOSED', 'COMPLETED'],
      ['OPEN이고 시작 전이면 예정이다', 'OPEN', 'SCHEDULED'],
      ['상태가 없으면 시각으로 판정한다', null, 'SCHEDULED'],
    ] as const)('%s', (_, sessionStatus, expected) => {
      setNow('2026-11-28T15:00:00');
      expect(
        toSessionStatus(sessionStatus, '2026-11-28T19:00:00', '2026-11-28T21:00:00', false),
      ).toBe(expected);
    });
  });
});
