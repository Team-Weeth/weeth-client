import { renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { useParentSessionGroup } from '@/hooks/queries/admin/useParentSessionGroup';
import { createQueryClient, createWrapper } from '@/test-utils/query';
import type { Schedule } from '@/types/admin/schedule';

jest.mock('@/stores', () => ({ useClubId: () => 'club-1' }));

const SESSION: Schedule = {
  id: 2,
  title: '정기 세션',
  type: 'SESSION',
  start: '2026-02-03T19:00:00',
  end: '2026-02-03T21:00:00',
  location: '공학관',
  cardinal: 7,
};

const GROUP = { groupId: 5, recurrenceType: 'WEEKLY', sessions: [{ id: 2 }] };

/** 호출 순서대로 그룹 목록을 응답 (마지막 응답 반복). 요청 URL을 기록해 반환 */
function mockSessionLists(...responses: object[][]) {
  const requests: URL[] = [];
  server.use(
    http.get('/api/proxy/admin/clubs/:clubId/sessions', ({ request }) => {
      const sessions = responses[Math.min(requests.length, responses.length - 1)];
      requests.push(new URL(request.url));
      return HttpResponse.json({ code: 200, message: '성공', data: { thisWeek: [], sessions } });
    }),
  );
  return requests;
}

function renderParentGroupHook() {
  return renderHook(() => useParentSessionGroup(), {
    wrapper: createWrapper(createQueryClient()),
  }).result.current;
}

describe('useParentSessionGroup', () => {
  it('세션이 시작하는 달과 기수로 조회해 속한 반복 그룹을 반환한다', async () => {
    const requests = mockSessionLists([GROUP]);

    const group = await renderParentGroupHook().fetchParentGroup(SESSION);

    expect(group?.groupId).toBe(5);
    expect(requests).toHaveLength(1);
    expect(Object.fromEntries(requests[0].searchParams)).toEqual({
      cardinal: '7',
      start: '2026-02-01T00:00:00',
      end: '2026-02-28T23:59:59',
    });
  });

  it('일반 일정은 조회하지 않는다', async () => {
    const requests = mockSessionLists([GROUP]);

    const group = await renderParentGroupHook().fetchParentGroup({ ...SESSION, type: 'EVENT' });

    expect(group).toBeUndefined();
    expect(requests).toHaveLength(0);
  });

  it('캐시된 목록에 없는 세션은 새로 조회해 찾는다', async () => {
    const requests = mockSessionLists([], [GROUP]);

    const group = await renderParentGroupHook().fetchParentGroup(SESSION);

    expect(group?.groupId).toBe(5);
    expect(requests).toHaveLength(2);
  });

  it('새로 조회해도 없으면 단발 세션으로 처리하지 않고 예외를 던진다', async () => {
    mockSessionLists([]);

    await expect(renderParentGroupHook().fetchParentGroup(SESSION)).rejects.toThrow();
  });
});
