import { listRegisteredTours, getTourSeenKey, TOUR_REGISTRY } from '@/tours/registry';

import type { TourDefinition } from '@/tours/types';

describe('TOUR_REGISTRY', () => {
  it('어드민 일정 관리·모아보기·세션 반복 설정 투어가 등록돼 있다', () => {
    expect(listRegisteredTours().map((tour) => tour.id)).toEqual([
      'admin-schedule',
      'admin-schedule-overview',
      'admin-session-recurrence',
      'admin-schedule-mobile',
      'admin-schedule-overview-mobile',
    ]);
  });

  it.each([
    ['/club-1/admin/schedule', 'tablet', 'admin-schedule'],
    ['/club-1/admin/schedule', 'mobile', 'admin-schedule-mobile'],
    ['/club-1/admin/schedule/overview', 'tablet', 'admin-schedule-overview'],
    ['/club-1/admin/schedule/overview', 'mobile', 'admin-schedule-overview-mobile'],
  ])('%s의 %s 폭에는 컨텍스트 없는 투어 중 %s만 일치한다', (pathname, viewport, expectedId) => {
    const matched = listRegisteredTours().filter(
      (tour) =>
        !tour.context && tour.match(pathname) && (!tour.viewport || tour.viewport === viewport),
    );
    expect(matched.map((tour) => tour.id)).toEqual([expectedId]);
  });

  it.each(['/club-1/admin/schedule', '/club-1/admin/schedule/overview'])(
    '세션 반복 설정 투어는 %s에서 세션 생성 컨텍스트로만 실행된다',
    (pathname) => {
      const tour = TOUR_REGISTRY['admin-session-recurrence'];
      expect(tour.match(pathname)).toBe(true);
      expect(tour.context).toBe('session-create');
      // PC 모달과 모바일 생성 페이지가 같은 폼을 쓰므로 폭 제한 없음
      expect(tour.viewport).toBeUndefined();
    },
  );

  it('일정 관리 투어가 모아보기 투어보다 먼저 실행된다', () => {
    expect(TOUR_REGISTRY['admin-schedule'].priority).toBeLessThan(
      TOUR_REGISTRY['admin-schedule-overview'].priority,
    );
  });

  // 등록된 투어가 늘어나도 별도 수정 없이 모두 검증
  describe('등록된 각 투어의 불변식', () => {
    const entries = Object.entries(TOUR_REGISTRY) as Array<[string, TourDefinition]>;
    const tours = entries.map(([, tour]) => tour);

    it('키와 id가 일치한다', () => {
      entries.forEach(([key, tour]) => {
        expect(tour.id).toBe(key);
      });
    });

    it('priority가 레지스트리 전체에서 유일하다', () => {
      const priorities = tours.map((tour) => tour.priority);
      expect(new Set(priorities).size).toBe(priorities.length);
    });

    it('version이 1 이상이다', () => {
      tours.forEach((tour) => {
        expect(tour.version).toBeGreaterThanOrEqual(1);
      });
    });

    // 사전순 비교로 만료를 판정하므로 자릿수가 어긋나면 잘못된 날에 만료됨
    it('expiresAt이 있으면 유효한 YYYY-MM-DD 날짜다', () => {
      tours.forEach(({ expiresAt }) => {
        if (!expiresAt) return;
        expect(new Date(`${expiresAt}T00:00:00Z`).toISOString().slice(0, 10)).toBe(expiresAt);
      });
    });

    it('스텝 id가 투어 내에서 유일하다', () => {
      tours.forEach((tour) => {
        const ids = tour.steps.map((step) => step.id);
        expect(new Set(ids).size).toBe(ids.length);
      });
    });

    it('모든 step.target은 tourSelector(`${투어id}.<step>`) 형태다', () => {
      tours.forEach((tour) => {
        tour.steps.forEach((step) => {
          expect(typeof step.target).toBe('string');
          expect(step.target as string).toMatch(
            new RegExp(`^\\[data-tour="${tour.id}\\.[^"]+"\\]$`),
          );
        });
      });
    });
  });
});

describe('getTourSeenKey', () => {
  it('userId:clubId:tourId 형태를 만든다', () => {
    expect(getTourSeenKey(1, 'club-1', 'admin-warning')).toBe('1:club-1:admin-warning');
  });

  it('userId가 null이면 anonymous로 대체한다', () => {
    expect(getTourSeenKey(null, 'club-1', 'admin-warning')).toBe('anonymous:club-1:admin-warning');
  });
});

describe('런타임 react-joyride import 가드', () => {
  it('react-joyride를 import하지 않고도 로드된다', async () => {
    jest.resetModules();
    jest.doMock('react-joyride', () => {
      throw new Error('src/tours/** must not import react-joyride at runtime');
    });

    await expect(import('@/tours/registry')).resolves.toBeDefined();

    jest.dontMock('react-joyride');
    jest.resetModules();
  });
});
