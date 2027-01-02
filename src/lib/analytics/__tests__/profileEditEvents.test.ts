import { trackGA } from '@/lib/analytics/ga';
import {
  toProfileEditEntryPoint,
  trackProfileEditExit,
  trackProfileEditOpen,
  trackProfileEditSave,
} from '@/lib/analytics/profileEditEvents';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('toProfileEditEntryPoint', () => {
  it.each([
    ['mypage_menu', 'mypage_menu'],
    ['home_profile_incomplete', 'home_profile_incomplete'],
    ['profile_management', 'profile_management'],
    ['unknown', 'direct'],
    [null, 'direct'],
  ] as const)('from=%p 이면 %p', (value, expected) => {
    expect(toProfileEditEntryPoint(value)).toBe(expected);
  });
});

describe('profile edit events', () => {
  it('open은 진입 경로와 빈 필수 항목 수를 snake_case로 담는다', () => {
    trackProfileEditOpen({
      clubId: 'club-1',
      screen: 'my_info_edit',
      entryPoint: 'mypage_menu',
      personalInfoIncomplete: true,
      emptyRequiredCount: 2,
    });

    expect(mockTrackGA).toHaveBeenCalledWith('profile_edit_open', {
      club_id: 'club-1',
      screen: 'my_info_edit',
      entry_point: 'mypage_menu',
      personal_info_incomplete: true,
      empty_required_count: 2,
    });
  });

  it('save는 무엇을 바꿨는지만 담는다', () => {
    trackProfileEditSave({
      clubId: 'club-1',
      screen: 'my_info_edit',
      profileChanged: true,
      personalInfoChanged: false,
      bioAdded: true,
    });

    expect(mockTrackGA).toHaveBeenCalledWith('profile_edit_save', {
      club_id: 'club-1',
      screen: 'my_info_edit',
      profile_changed: true,
      personal_info_changed: false,
      bio_added: true,
    });
  });

  it('exit는 고치던 중이었는지와 빈 필수 항목 수를 담는다', () => {
    trackProfileEditExit({
      clubId: 'club-1',
      screen: 'my_info_edit',
      wasEditing: false,
      emptyRequiredCount: 1,
    });

    expect(mockTrackGA).toHaveBeenCalledWith('profile_edit_exit', {
      club_id: 'club-1',
      screen: 'my_info_edit',
      was_editing: false,
      empty_required_count: 1,
    });
  });
});
