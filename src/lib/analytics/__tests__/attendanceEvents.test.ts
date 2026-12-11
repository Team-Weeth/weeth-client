import { trackGA } from '@/lib/analytics/ga';
import {
  trackAttendanceCheck,
  trackAttendanceFail,
  trackProfileEdit,
} from '@/lib/analytics/attendanceEvents';
import { ATTENDANCE_ERROR_CODE } from '@/constants/attendance/error';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('attendance events', () => {
  it.each(['qr', 'code'] as const)('출석 성공에 동아리·세션·method(%s)를 담는다', (method) => {
    trackAttendanceCheck({ clubId: 'club-1', sessionId: 4, method });

    expect(mockTrackGA).toHaveBeenCalledWith('attendance_check', {
      club_id: 'club-1',
      session_id: 4,
      method,
    });
  });

  it.each([
    [ATTENDANCE_ERROR_CODE.CODE_MISMATCH, ATTENDANCE_ERROR_CODE.CODE_MISMATCH],
    [undefined, null],
  ])('출석 실패 errorCode=%p 이면 error_code=%p (method 포함)', (errorCode, expected) => {
    trackAttendanceFail({ clubId: 'club-1', sessionId: 4, method: 'qr', errorCode });

    expect(mockTrackGA).toHaveBeenCalledWith('attendance_fail', {
      club_id: 'club-1',
      session_id: 4,
      method: 'qr',
      error_code: expected,
    });
  });
});

describe('trackProfileEdit', () => {
  it('동아리만 담고 수정 내용은 보내지 않는다', () => {
    trackProfileEdit({ clubId: 'club-1' });

    expect(mockTrackGA).toHaveBeenCalledWith('profile_edit', { club_id: 'club-1' });
  });
});
