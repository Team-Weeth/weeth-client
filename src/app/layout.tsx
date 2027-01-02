import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LoginAnalytics } from '@/components/auth/LoginAnalytics';
import { Toaster } from '@/components/ui/Toaster';
import { MSWProvider } from '@/providers/msw-provider';
import { QueryProvider } from '@/providers/query-provider';
import { Inter } from 'next/font/google';
import { ThemeProvider } from '@/providers/theme-provider';
import { cn } from '@/lib/cn';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { GoogleAnalytics, GoogleTagManager } from '@next/third-parties/google';
import './globals.css';

const isProduction = process.env.NEXT_PUBLIC_APP_ENV === 'production';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.weeth.kr'),
  title: {
    default: '우리 동아리만의 사이트를 원한다면, 위드',
    template: '%s | Weeth',
  },
  description:
    '동아리의 출석부터 활동 공유까지! 위드에서 동아리만의 사이트를 개설하여 관리해보세요.',
  icons: {
    icon: '/assets/favicon/favicon.svg',
  },
  openGraph: {
    description:
      '동아리의 출석부터 활동 공유까지! 위드에서 동아리만의 사이트를 개설하여 관리해보세요.',
    images: [
      {
        url: '/assets/og/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Weeth',
      },
    ],
    type: 'website',
    locale: 'ko_KR',
  },
  twitter: {
    card: 'summary_large_image',
    description:
      '동아리의 출석부터 활동 공유까지! 위드에서 동아리만의 사이트를 개설하여 관리해보세요.',
    images: ['/assets/og/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/PretendardVariable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var isLanding=/^\\/(?:landing|play|release-notes|[^\\/]+\\/event)(?:\\/|$)/.test(location.pathname);if(isLanding){document.documentElement.classList.remove('dark');return;}var t=localStorage.getItem('weeth-theme');var mode='auto';if(t){var parsed=JSON.parse(t);var state=parsed&&parsed.state?parsed.state:{};mode=state.mode||'auto';}var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var shouldDark=mode==='auto'?prefersDark:mode==='dark';document.documentElement.classList.toggle('dark',shouldDark);}catch(e){}})()`,
          }}
        />
        {isProduction && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window,document,"clarity","script","w4xcdiytv2");`,
            }}
          />
        )}
      </head>
      <body className={cn(inter.variable, 'w-full antialiased')}>
        <MSWProvider>
          <QueryProvider>
            <ThemeProvider>
              <TooltipProvider>
                {children}
                <Toaster />
                <LoginAnalytics />
              </TooltipProvider>
            </ThemeProvider>
          </QueryProvider>
        </MSWProvider>
      </body>
      {isProduction && <GoogleTagManager gtmId="GTM-MWBK5ZKS" />}
      {isProduction && <GoogleAnalytics gaId="G-9RW2TCLMVF" />}
    </html>
  );
}
