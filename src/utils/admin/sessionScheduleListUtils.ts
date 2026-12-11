import type { AdminSessionGroup } from '@/types/admin/session';

function formatShortDate(dateStr: string): string {
  return dateStr.slice(2).replace(/-/g, '.');
}

function formatGroupDateRange(start: string, end: string | null): string {
  const shortStart = formatShortDate(start);
  if (!end) return shortStart;
  const [, m, d] = end.split('-');
  return `${shortStart} ~ ${m}.${d}`;
}

function extractTime(isoStr: string): string {
  return isoStr.slice(11, 16);
}

function formatTimeRange(start: string, end: string): string {
  return `${extractTime(start)} - ${extractTime(end)}`;
}

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

function formatSessionDate(isoStr: string): string {
  const datePart = isoStr.slice(0, 10);
  const short = formatShortDate(datePart);
  const day = DAY_LABELS[new Date(`${datePart}T12:00:00`).getDay()];
  return `${short} (${day})`;
}

/**
 * 반복 주기 문구. 예: 매주 수, 매일, 매월 23일.
 * 서버의 recurrenceDescription("매주 수요일 18시")은 시각을 포함하고, 실제 회차 시간과 다른 경우도 있어
 * (예: "매일 0시"인데 회차는 17:00 시작) 쓰지 않는다. 반복 유형과 첫 회차 날짜로 직접 만든다.
 * 시간은 formatTimeRange로 따로 붙인다.
 */
function formatRecurrenceCycle(group: AdminSessionGroup): string {
  const datePart = group.sessions[0]?.start.slice(0, 10) ?? group.startDate;
  const date = new Date(`${datePart}T12:00:00`);
  switch (group.recurrenceType) {
    case 'WEEKLY':
      return `매주 ${DAY_LABELS[date.getDay()]}`;
    case 'DAILY':
      return '매일';
    case 'MONTHLY':
      return `매월 ${date.getDate()}일`;
    default:
      return '단일';
  }
}

function isRepeating(group: AdminSessionGroup): boolean {
  return group.recurrenceType !== null && group.recurrenceType !== 'NONE';
}

export {
  formatGroupDateRange,
  formatTimeRange,
  formatSessionDate,
  formatRecurrenceCycle,
  isRepeating,
};
