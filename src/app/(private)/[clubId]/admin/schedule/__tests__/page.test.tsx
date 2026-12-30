/** @jest-environment node */

import { redirect } from 'next/navigation';
import { ScheduleManagementContent } from '@/components/admin/schedule/general/ScheduleManagementContent';
import { DEFAULT_CLUB_FEATURES } from '@/flags/club-features/definitions';
import SchedulePage from '../page';

jest.mock('next/navigation', () => ({
  redirect: jest.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
}));
jest.mock('@/components/admin/schedule/general/ScheduleManagementContent', () => ({
  ScheduleManagementContent: () => null,
}));

jest.mock('@/flags/club-features/server', () => ({
  getClubFeatures: jest.fn(() => Promise.resolve(DEFAULT_CLUB_FEATURES)),
}));

const mockRedirect = jest.mocked(redirect);

function props(searchParams: Record<string, string | string[] | undefined> = {}) {
  return {
    params: Promise.resolve({ clubId: 'club-a' }),
    searchParams: Promise.resolve(searchParams),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('/admin/schedule', () => {
  it('캘린더형 일정 관리 화면을 보여준다', async () => {
    const element = await SchedulePage(props());

    expect(element.props.features).toEqual(DEFAULT_CLUB_FEATURES);
    expect(element.props.children.type).toBe(ScheduleManagementContent);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('tab 쿼리가 있으면 쿼리를 유지한 채 /admin/schedule/overview로 넘긴다', async () => {
    await expect(SchedulePage(props({ tab: 'session', year: '2026' }))).rejects.toThrow(
      'NEXT_REDIRECT',
    );
    expect(mockRedirect).toHaveBeenCalledWith(
      '/club-a/admin/schedule/overview?tab=session&year=2026',
    );
  });
});
