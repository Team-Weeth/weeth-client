import { render } from '@testing-library/react';

import { LoginAnalytics } from '@/components/auth/LoginAnalytics';
import { LOGIN_METHOD_COOKIE_KEY } from '@/constants/analytics';
import { trackLogin } from '@/lib/analytics/authEvents';

jest.mock('@/lib/analytics/authEvents', () => ({
  ...jest.requireActual('@/lib/analytics/authEvents'),
  trackLogin: jest.fn(),
}));

const mockTrackLogin = jest.mocked(trackLogin);

function setLoginCookie(value: string) {
  document.cookie = `${LOGIN_METHOD_COOKIE_KEY}=${value}; path=/`;
}

function hasLoginCookie() {
  return document.cookie.includes(`${LOGIN_METHOD_COOKIE_KEY}=`);
}

afterEach(() => {
  document.cookie = `${LOGIN_METHOD_COOKIE_KEY}=; path=/; max-age=0`;
  jest.clearAllMocks();
});

describe('LoginAnalytics', () => {
  it('로그인 쿠키가 없으면 이벤트를 보내지 않는다', () => {
    render(<LoginAnalytics />);

    expect(mockTrackLogin).not.toHaveBeenCalled();
  });

  it('로그인 쿠키가 있으면 수단을 담아 login을 보내고 쿠키를 지운다', () => {
    setLoginCookie('kakao');

    render(<LoginAnalytics />);

    expect(mockTrackLogin).toHaveBeenCalledWith({ method: 'kakao' });
    expect(hasLoginCookie()).toBe(false);
  });

  it('알 수 없는 값이면 이벤트 없이 쿠키만 지운다', () => {
    setLoginCookie('unknown');

    render(<LoginAnalytics />);

    expect(mockTrackLogin).not.toHaveBeenCalled();
    expect(hasLoginCookie()).toBe(false);
  });

  it('다시 마운트돼도 한 번만 보낸다', () => {
    setLoginCookie('apple');

    render(<LoginAnalytics />).unmount();
    render(<LoginAnalytics />);

    expect(mockTrackLogin).toHaveBeenCalledTimes(1);
  });
});
