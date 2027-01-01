import { API_BASE_PATH } from '@/constants/api';

interface NativeAppleTokens {
  accessToken: string;
  refreshToken: string;
  registered: boolean;
  name: string | null;
}

/**
 * Capacitor 네이티브 환경에서 ASAuthorizationAppleIDProvider를 호출하고,
 * 받은 authorizationCode로 백엔드에 직접 POST하여 토큰을 받아온다.
 * 웹 OAuth 리다이렉트 흐름을 완전히 우회하므로 쿠키 격리 문제 없음.
 */
async function nativeAppleLogin(): Promise<NativeAppleTokens> {
  const { SignInWithApple } = await import('@capacitor-community/apple-sign-in');

  const result = await SignInWithApple.authorize({
    clientId: process.env.NEXT_PUBLIC_APPLE_CLIENT_ID ?? '',
    redirectURI: process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI ?? '',
    scopes: 'name email',
  });

  const { authorizationCode, identityToken } = result.response;

  if (!authorizationCode) {
    throw new Error('Apple Sign In: authorizationCode 없음');
  }

  const response = await fetch(`${API_BASE_PATH}/users/social/apple`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      authCode: authorizationCode,
      identityToken,
    }),
  });

  if (!response.ok) {
    throw new Error(`Apple OAuth 실패: HTTP ${response.status}`);
  }

  const json = await response.json();
  const { accessToken, refreshToken, registered, name } = json.data;

  if (!accessToken || !refreshToken) {
    throw new Error('Apple OAuth: 토큰 응답 누락');
  }

  return { accessToken, refreshToken, registered: !!registered, name: name ?? null };
}

export { nativeAppleLogin };
export type { NativeAppleTokens };
