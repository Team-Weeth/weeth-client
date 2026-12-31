import { formatKoreanTimeRange } from '@/utils/shared/date';

describe('formatKoreanTimeRange', () => {
  it('하루 일정은 시간만 표시한다', () => {
    expect(formatKoreanTimeRange('2026-03-09T14:00:00', '2026-03-09T16:00:00')).toBe(
      '14:00 ~ 16:00',
    );
  });

  it('여러 날 일정은 날짜와 시간을 함께 표시한다', () => {
    expect(formatKoreanTimeRange('2026-12-04T10:00:00', '2026-12-06T18:00:00')).toBe(
      '12월 4일 (금) 10:00 ~ 12월 6일 (일) 18:00',
    );
  });
});
