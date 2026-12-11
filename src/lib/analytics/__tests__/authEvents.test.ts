import { trackGA } from '@/lib/analytics/ga';
import {
  isLoginMethod,
  trackLogin,
  trackSignUpComplete,
  trackSignUpStart,
  trackSignUpSubmit,
} from '@/lib/analytics/authEvents';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('sign up funnel events', () => {
  it.each([
    ['sign_up_start', trackSignUpStart],
    ['sign_up_submit', trackSignUpSubmit],
    ['sign_up_complete', trackSignUpComplete],
  ] as const)('%s 에 초대 intent와 동아리를 담는다', (name, track) => {
    track({ intent: 'join', clubId: 'club-1' });

    expect(mockTrackGA).toHaveBeenCalledWith(name, { intent: 'join', club_id: 'club-1' });
  });

  it('초대 플로우가 아니면 intent와 club_id를 null로 보낸다', () => {
    trackSignUpStart({});

    expect(mockTrackGA).toHaveBeenCalledWith('sign_up_start', { intent: null, club_id: null });
  });
});

describe('trackLogin', () => {
  it('로그인 수단을 method로 보낸다', () => {
    trackLogin({ method: 'apple' });

    expect(mockTrackGA).toHaveBeenCalledWith('login', { method: 'apple' });
  });
});

describe('isLoginMethod', () => {
  it.each([
    ['kakao', true],
    ['apple', true],
    ['google', false],
    ['', false],
    [null, false],
  ])('%p → %p', (value, expected) => {
    expect(isLoginMethod(value)).toBe(expected);
  });
});
