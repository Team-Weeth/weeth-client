'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { agreeTermsAction } from '@/lib/actions/auth';
import {
  trackSignUpComplete,
  trackSignUpStart,
  trackSignUpSubmit,
} from '@/lib/analytics/authEvents';
import { APPLE_PENDING_STATE_KEY } from '@/constants/apple';
import { encodeOAuthState } from '@/lib/auth/oauthState';
import { getPostLoginUrl } from '@/lib/auth/redirectPaths';
import { isNativeApp } from '@/lib/native';
import { toastError } from '@/stores/useToastStore';

import dynamic from 'next/dynamic';

import { LoginCard } from './LoginCard';

const TermsAgreementModal = dynamic(() =>
  import('./TermsAgreementModal').then((m) => m.TermsAgreementModal),
);

interface LoginPageClientProps {
  defaultTermsOpen?: boolean;
  intent?: string;
  clubId?: string;
  code?: string;
  redirectPath?: string;
}

function LoginPageClient({
  defaultTermsOpen = false,
  intent,
  clubId,
  code,
  redirectPath,
}: LoginPageClientProps) {
  const [termsOpen, setTermsOpen] = useState(defaultTermsOpen);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  // terms=true는 OAuth route가 신규 회원(registered=false)에게만 붙인다.
  useEffect(() => {
    if (defaultTermsOpen) trackSignUpStart({ intent, clubId });
  }, [defaultTermsOpen, intent, clubId]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsLoading(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  async function handleNativeAppleLogin() {
    setIsLoading(true);
    try {
      const { nativeAppleLogin } = await import('@/lib/auth/nativeAppleLogin');
      const tokens = await nativeAppleLogin();

      // httpOnly 쿠키로 토큰 저장
      await fetch('/api/auth/set-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          name: tokens.name,
          loginMethod: 'apple',
        }),
      });

      if (!tokens.registered) {
        setTermsOpen(true);
        trackSignUpStart({ intent, clubId });
        setIsLoading(false);
        return;
      }

      router.push(getPostLoginUrl({ intent, clubId, code, redirectPath }));
    } catch {
      toastError('Apple 로그인에 실패했습니다.');
      setIsLoading(false);
    }
  }

  function handleAppleLoginStart() {
    // 네이티브 앱: ASAuthorizationAppleIDProvider를 직접 호출하여 쿠키 격리 우회
    if (isNativeApp()) {
      handleNativeAppleLogin();
      return;
    }

    // 웹: 기존 OAuth 리다이렉트 흐름
    const clientId = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
    const redirectUri = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI;
    if (!clientId || !redirectUri) return;

    const pendingState = encodeOAuthState({ intent, clubId, code, redirectPath });
    if (pendingState) {
      document.cookie = `${APPLE_PENDING_STATE_KEY}=${encodeURIComponent(pendingState)}; path=/; max-age=600; secure; samesite=lax`;
    } else {
      document.cookie = `${APPLE_PENDING_STATE_KEY}=; path=/; max-age=0; secure; samesite=lax`;
    }

    const params = new URLSearchParams({
      response_type: 'code id_token',
      response_mode: 'form_post',
      scope: 'name email',
      client_id: clientId,
      redirect_uri: redirectUri,
    });

    setIsLoading(true);
    window.location.href = `https://appleid.apple.com/auth/authorize?${params}`;
  }

  function handleKakaoLoginStart() {
    const clientId = process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID;
    const redirectUri = process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI;
    const params = new URLSearchParams({ response_type: 'code' });
    if (clientId) params.set('client_id', clientId);
    if (redirectUri) params.set('redirect_uri', `${window.location.origin}${redirectUri}`);

    const state = encodeOAuthState({ intent, clubId, code, redirectPath });
    if (state) params.set('state', state);

    setIsLoading(true);
    window.location.href = `https://kauth.kakao.com/oauth/authorize?${params}`;
  }

  return (
    <div className="tablet:px-0 tablet:py-0 flex min-h-screen flex-col items-center justify-center gap-10 px-400 py-600">
      <div className="typo-h3 text-text-strong text-center">
        우리 동아리만의 공간을 만들어보세요
        <br />
        Weeth에서 함께 활동을 이어가세요
      </div>
      <LoginCard
        isLoading={isLoading}
        onKakaoLogin={handleKakaoLoginStart}
        onAppleLogin={handleAppleLoginStart}
      />
      <TermsAgreementModal
        open={termsOpen}
        onOpenChange={setTermsOpen}
        onAgree={async () => {
          trackSignUpSubmit({ intent, clubId });
          const result = await agreeTermsAction(intent, clubId, code, redirectPath);
          if ('error' in result) {
            toastError(result.error);
            return;
          }
          trackSignUpComplete({ intent, clubId });
          router.push(result.redirectUrl);
        }}
      />
    </div>
  );
}

export { LoginPageClient };
