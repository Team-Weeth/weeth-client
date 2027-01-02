/** @jest-environment node */

import { getDevFlagOverrides } from '@/flags/club-features/server';
import {
  isReleaseNotesEnabled,
  isReleaseNotesVisible,
  RELEASE_NOTES_ENABLED_FLAG,
} from '@/flags/release-notes/server';
import { getAllFeatureFlags } from '@/lib/flagsmith';

jest.mock('server-only', () => ({}));
jest.mock('next/cache', () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
jest.mock('@/lib/flagsmith', () => ({ getAllFeatureFlags: jest.fn() }));
jest.mock('@/flags/club-features/server', () => ({ getDevFlagOverrides: jest.fn() }));

const mockGetAllFeatureFlags = jest.mocked(getAllFeatureFlags);
const mockGetDevFlagOverrides = jest.mocked(getDevFlagOverrides);

describe('release notes flag', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetDevFlagOverrides.mockResolvedValue({});
  });

  it('플래그 이름은 release_notes_enabled 이다', () => {
    expect(RELEASE_NOTES_ENABLED_FLAG).toBe('release_notes_enabled');
  });

  it('club identity 없이 서비스 전체 값으로 조회한다', async () => {
    mockGetAllFeatureFlags.mockResolvedValue({ release_notes_enabled: true });

    await expect(isReleaseNotesEnabled()).resolves.toBe(true);
    expect(mockGetAllFeatureFlags).toHaveBeenCalledWith();
  });

  it('조회에 실패하면 기본값으로 숨기지 않고 예외를 던진다', async () => {
    mockGetAllFeatureFlags.mockRejectedValue(new Error('network'));

    await expect(isReleaseNotesEnabled()).rejects.toThrow('network');
  });

  it('Flagsmith 값이 true가 아니면 닫힌 것으로 본다', async () => {
    mockGetAllFeatureFlags.mockResolvedValue({ release_notes_enabled: false });

    await expect(isReleaseNotesEnabled()).resolves.toBe(false);
  });

  describe('isReleaseNotesVisible', () => {
    it('덮어쓰기가 없으면 Flagsmith 값을 따른다', async () => {
      mockGetAllFeatureFlags.mockResolvedValue({ release_notes_enabled: true });

      await expect(isReleaseNotesVisible()).resolves.toBe(true);
    });

    it('조회에 실패하면 이번 요청은 닫힌 것으로 본다', async () => {
      mockGetAllFeatureFlags.mockRejectedValue(new Error('network'));

      await expect(isReleaseNotesVisible()).resolves.toBe(false);
    });

    it.each([true, false])(
      '개발용 덮어쓰기 값(%s)이 있으면 Flagsmith 조회 없이 그 값을 따른다',
      async (value) => {
        mockGetDevFlagOverrides.mockResolvedValue({ release_notes_enabled: value });

        await expect(isReleaseNotesVisible()).resolves.toBe(value);
        expect(mockGetAllFeatureFlags).not.toHaveBeenCalled();
      },
    );
  });
});
