import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect as nextRedirect } from 'next/navigation';
import { LoginPageClient } from '@/components/auth/LoginPageClient';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@/lib/apis/cookies';
import { isSafeRedirectPath } from '@/lib/auth/redirectPaths';

export const metadata: Metadata = { title: '로그인' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    terms?: string;
    intent?: string;
    clubId?: string;
    code?: string;
    redirect?: string | string[];
    expired?: string;
  }>;
}) {
  const { terms, intent, clubId, code, redirect, expired } = await searchParams;
  const resolvedRedirect = Array.isArray(redirect) ? redirect[0] : redirect;

  const isSessionExpired = expired === 'true';

  const cookieStore = await cookies();
  const hasToken = cookieStore.has(ACCESS_TOKEN_KEY) || cookieStore.has(REFRESH_TOKEN_KEY);
  // 만료로 넘어온 경우 무효한 토큰이 남아 있으면 원래 화면과 로그인 사이를 반복하므로 제외
  if (hasToken && !isSessionExpired && !terms && !intent && !code) {
    nextRedirect(isSafeRedirectPath(resolvedRedirect) ? resolvedRedirect : '/hub');
  }

  return (
    <LoginPageClient
      defaultTermsOpen={terms === 'true'}
      intent={intent}
      clubId={clubId}
      code={code}
      redirectPath={resolvedRedirect}
      isSessionExpired={isSessionExpired}
    />
  );
}
