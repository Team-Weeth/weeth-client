import { buildDownloadUrl, isNativeApp, openOriginalInNativeApp } from '@/lib/download';

const FILE_URL =
  'https://cdn.weeth.kr/COMMENT/2026-12/00000000-0000-4000-8000-000000000002_empty_sample.pdf';

function setNativePlatform(isNative: boolean | undefined) {
  const win = window as Window & { Capacitor?: { isNativePlatform: () => boolean } };
  if (isNative === undefined) delete win.Capacitor;
  else win.Capacitor = { isNativePlatform: () => isNative };
}

afterEach(() => setNativePlatform(undefined));

describe('buildDownloadUrl', () => {
  it('원본 주소와 파일명을 담은 프록시 경로를 만든다', () => {
    const href = new URL(buildDownloadUrl(FILE_URL, 'empty_sample.pdf'), 'http://localhost');
    expect(href.pathname).toBe('/api/download');
    expect(href.searchParams.get('url')).toBe(FILE_URL);
    expect(href.searchParams.get('fileName')).toBe('empty_sample.pdf');
  });
});

describe('openOriginalInNativeApp', () => {
  it.each([
    ['Capacitor 없음(웹)', undefined],
    ['Capacitor 웹 플랫폼', false],
  ])('%s이면 기본 링크 동작(프록시 다운로드)을 막지 않는다', (_, isNative) => {
    setNativePlatform(isNative);
    const event = { preventDefault: jest.fn() };
    const navigate = jest.fn();

    expect(isNativeApp()).toBe(false);
    expect(openOriginalInNativeApp(event, FILE_URL, navigate)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('네이티브 앱이면 기본 동작을 막고 원본 주소로 이동한다', () => {
    setNativePlatform(true);
    const event = { preventDefault: jest.fn() };
    const navigate = jest.fn();

    expect(openOriginalInNativeApp(event, FILE_URL, navigate)).toBe(true);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(FILE_URL);
  });
});
