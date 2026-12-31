export type CalendarScheduleType = 'SESSION' | 'EVENT';

export interface CalendarSchedule {
  id: number;
  title: string;
  start: string;
  end: string;
  type: CalendarScheduleType;
  location?: string;
}

export type AttendanceStatus = 'UPCOMING' | 'OPEN' | 'COMPLETED' | 'ABSENT';

export interface AttendeeInfo {
  /** 동아리 멤버 id. 없으면 멤버 상세를 열 수 없음 */
  clubMemberId?: number;
  name: string;
  imageUrl?: string;
  department?: string;
  position?: string;
}

export interface ScheduleDetail extends CalendarSchedule {
  host?: AttendeeInfo;
  attendees?: AttendeeInfo[];
  attendeeCount?: number;
  dDay?: number;
  hasAttendanceCheck?: boolean;
  attendanceStatus?: AttendanceStatus;
  attendanceCompletedAt?: string;
  description?: string;
  clubId?: string | null;
}
