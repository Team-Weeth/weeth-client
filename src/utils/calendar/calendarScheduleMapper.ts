import { computeDDay } from '@/utils/shared/date';
import type {
  ScheduleItem as ApiScheduleItem,
  ScheduleDetail as ApiScheduleDetail,
} from '@/types/api/schedule';
import type { AdminScheduleDetail } from '@/types/admin/schedule';
import type { ScheduleDetail } from '@/types/calendar';

const ROLE_LABEL: Record<string, string> = {
  LEAD: '리더',
  ADMIN: '운영진',
  USER: '부원',
};

/** ScheduleItem (월별 목록) → UI ScheduleDetail (기본 필드만) */
function toBaseUiSchedule(item: ApiScheduleItem): ScheduleDetail {
  return {
    id: item.id,
    title: item.title,
    start: item.start,
    end: item.end,
    type: item.type,
    location: item.location,
    dDay: computeDDay(item.start),
  };
}

function toUiAttendees(attendees: ApiScheduleDetail['attendees'] | null | undefined) {
  return attendees?.map((a) => ({
    clubMemberId: a.clubMemberId ?? undefined,
    name: a.name,
    department: a.department,
    imageUrl: a.profileImageUrl ?? undefined,
    position: ROLE_LABEL[a.role] ?? a.role,
  }));
}

/** API ScheduleDetail (상세 응답) → UI ScheduleDetail (전체 필드) */
function toUiScheduleDetail(api: ApiScheduleDetail, clubId: string | null): ScheduleDetail {
  return {
    id: api.id,
    title: api.title,
    start: api.start,
    end: api.end,
    type: api.type,
    location: api.location,
    description: api.description,
    dDay: computeDDay(api.start),
    clubId,
    host: api.creatorName
      ? {
          clubMemberId: api.creatorClubMemberId ?? undefined,
          name: api.creatorName,
          imageUrl: api.creatorProfileImageUrl ?? undefined,
        }
      : undefined,
    attendees: toUiAttendees(api.attendees),
    attendeeCount: api.totalAttendees,
    hasAttendanceCheck: api.type === 'SESSION' && api.myAttendanceStatus != null,
    attendanceStatus: api.myAttendanceStatus ?? undefined,
    attendanceCompletedAt: api.attendedAt,
  };
}

/**
 * 어드민 일정 상세 응답 → UI ScheduleDetail.
 * 어드민 응답에는 내 출석 상태(myAttendanceStatus·attendedAt)가 없어 출석 체크 영역은 표시하지 않음
 */
function toUiAdminScheduleDetail(api: AdminScheduleDetail, clubId: string | null): ScheduleDetail {
  return {
    id: api.id,
    title: api.title,
    start: api.start,
    end: api.end,
    type: api.type,
    location: api.location ?? undefined,
    description: api.description ?? undefined,
    dDay: computeDDay(api.start),
    clubId,
    host: api.creatorName
      ? {
          clubMemberId: api.creatorClubMemberId ?? undefined,
          name: api.creatorName,
          imageUrl: api.creatorProfileImageUrl ?? undefined,
        }
      : undefined,
    attendees: toUiAttendees(api.attendees),
    attendeeCount: api.totalAttendees ?? undefined,
    hasAttendanceCheck: false,
  };
}

export { toBaseUiSchedule, toUiAdminScheduleDetail, toUiScheduleDetail };
