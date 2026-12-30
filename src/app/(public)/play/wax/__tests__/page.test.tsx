/** @jest-environment node */

import WaxPage, { generateMetadata } from '@/app/(public)/play/wax/page';
import { WaxGame } from '@/components/minigame/wax/WaxGame';
import { WaxPaused } from '@/components/minigame/wax/WaxPaused';
import { isWaxEnabled } from '@/flags/wax/server';

jest.mock('@/flags/wax/server', () => ({ isWaxEnabled: jest.fn() }));
jest.mock('@/components/minigame/wax/WaxGame', () => ({ WaxGame: () => null }));

const DEFAULT_PREVIEW_TITLE = '교수님 몰래 왁뿌볼';

describe('/play/wax 운영 스위치', () => {
  it('wax_enabled가 꺼져 있으면 게임 대신 쉬는 시간 화면을 보여준다', async () => {
    jest.mocked(isWaxEnabled).mockResolvedValue(false);
    expect((await WaxPage()).type).toBe(WaxPaused);
  });

  it('켜져 있으면 게임을 보여준다', async () => {
    jest.mocked(isWaxEnabled).mockResolvedValue(true);
    expect((await WaxPage()).type).toBe(WaxGame);
  });
});

describe('/play/wax 링크 미리보기', () => {
  let fetchMock: jest.SpyInstance;

  // msw가 beforeAll에서 fetch를 바꾸므로 그 뒤에 모킹
  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  function metadata(group?: string) {
    return generateMetadata({ searchParams: Promise.resolve({ group }) });
  }

  it('그룹이 없거나 형식이 틀리면 조회하지 않고 게임 제목과 이미지를 쓴다', async () => {
    for (const group of [undefined, '../users']) {
      const result = await metadata(group);
      expect(result.title).toBe('교수님 몰래 왁뿌볼');
      expect(result.openGraph?.title).toBe(DEFAULT_PREVIEW_TITLE);
      expect(result.twitter?.title).toBe(DEFAULT_PREVIEW_TITLE);
      expect(result.openGraph?.images).toEqual([
        expect.objectContaining({ url: '/assets/og/wax-og-image.png' }),
      ]);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('그룹 링크면 그룹 이름을 미리보기 제목에만 넣는다', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: { group: { name: '컴공 24학번' } } })),
    );
    const result = await metadata('a1b2c3d4e5f6');
    expect(result.openGraph?.title).toBe('컴공 24학번 왁뿌볼 랭킹');
    expect(result.title).toBe('교수님 몰래 왁뿌볼');
    // 서버 접근 로그에 남는 경로에는 id를 넣지 않음
    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost');
    expect(url.pathname).not.toContain('a1b2c3d4e5f6');
    expect(url.searchParams.get('groupId')).toBe('a1b2c3d4e5f6');
  });

  it('그룹 조회에 실패하면 게임 제목을 쓴다', async () => {
    fetchMock.mockRejectedValue(new Error('down'));
    const result = await metadata('a1b2c3d4e5f6');
    expect(result.title).toBe('교수님 몰래 왁뿌볼');
    expect(result.openGraph?.title).toBe(DEFAULT_PREVIEW_TITLE);
    expect(result.twitter?.title).toBe(DEFAULT_PREVIEW_TITLE);
  });
});
