import { resolveClubId } from '../helpers';
import { expect, FIGMA_VIEWPORTS, test } from './design-helpers';

// Figma: 어드민 > 일정 관리 > 다가오는 일정 (16078:83746, 258×212)
// 장소 길이와 일정 개수가 계정 데이터에 좌우되지 않도록 월별 조회 응답을 대체한다.

const LOCATION = '가천대학교 체육관 2층';

function toDateTime(daysLater: number, time: string) {
  const date = new Date();
  date.setDate(date.getDate() + daysLater);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${time}`;
}

test.describe('다가오는 일정', () => {
  test.use({ flagOverrides: { adminScheduleV2Enabled: true } });

  let clubId: string;
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({ storageState: 'e2e/.auth/user.json' });
    try {
      clubId = await resolveClubId(await context.newPage());
    } finally {
      await context.close();
    }
  });

  test.beforeEach(async ({ page }) => {
    const item = { cardinal: 1, sessionStatus: null };
    await page.route(/\/admin\/clubs\/[^/]+\/schedules\?/, (route) =>
      route.fulfill({
        json: {
          code: 200,
          message: '',
          data: {
            eventCount: 2,
            sessionGroupCount: 0,
            schedules: [
              {
                ...item,
                id: 1,
                type: 'EVENT',
                title: '인프콘 2024',
                location: LOCATION,
                start: toDateTime(1, '20:00:00'),
                end: toDateTime(1, '21:00:00'),
              },
              {
                ...item,
                id: 2,
                type: 'EVENT',
                title: '해커톤',
                location: '체육관',
                start: toDateTime(2, '12:30:00'),
                end: toDateTime(2, '13:30:00'),
              },
            ],
          },
        },
      }),
    );
    await page.goto(`/${clubId}/admin/schedule`);
  });

  test.describe('데스크톱', () => {
    test.use(FIGMA_VIEWPORTS.desktop);

    test('패널과 장소 툴팁', async ({ page, design }) => {
      const heading = page.getByText('다가오는 일정').locator('visible=true');
      const panel = heading.locator('..');
      const items = panel.getByRole('button');
      await expect(items).toHaveCount(2);

      await design.check('패널', panel, {
        height: 212,
        paddingTop: 18,
        paddingBottom: 18,
        paddingLeft: 16,
        rowGap: 14,
        borderRadius: 15,
        borderWidth: 1,
      });
      await design.check('제목', heading, { height: 18, fontSize: 14, lineHeight: 18 });
      await design.check('일정 항목', items.first(), {
        height: 68,
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 6,
        paddingRight: 8,
        columnGap: 7,
        borderRadius: 8,
      });
      await design.spacing('항목 사이', items.first(), items.last(), { vertical: 6 });

      const location = items.first().getByText(LOCATION);
      const time = items.first().getByText('오후 8:00');
      await design.check('장소 태그', location, { width: 70, height: 24, borderRadius: 8 });
      await design.check('시간 태그', time, { width: 70, height: 24, borderRadius: 8 });
      await design.spacing('장소 → 시간', location, time, { horizontal: 4 });

      // 가장 긴 시간 표기도 잘리지 않고 항목 안에 들어와야 함
      const longTime = items.last().getByText('오후 12:30');
      expect(await longTime.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await design.screenshot('panel', panel);

      await location.hover();
      const tooltip = page.locator('[data-slot="tooltip-content"]');
      await expect(tooltip).toContainText(LOCATION);
      const tooltipBox = await tooltip.boundingBox();
      const tagBox = await location.boundingBox();
      expect(tooltipBox!.y + tooltipBox!.height).toBeLessThanOrEqual(tagBox!.y);
      expect(Math.abs(tooltipBox!.x - tagBox!.x)).toBeLessThanOrEqual(1);
      await design.check('툴팁', tooltip, {
        backgroundColor: 'var(--color-container-floating)',
        color: 'var(--color-text-on-floating)',
      });
      await design.screenshot('tooltip');
    });
  });

  test.describe('태블릿', () => {
    test.use({ viewport: { width: 768, height: 1024 } });

    test('공간이 충분하면 장소를 줄이지 않고 전부 표시한다', async ({ page }) => {
      const panel = page.getByText('다가오는 일정').locator('visible=true').locator('..');
      const location = panel.getByText(LOCATION);

      await location.waitFor();
      expect(await location.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await location.hover();
      await expect(page.locator('[data-slot="tooltip-content"]')).toHaveCount(0);
    });
  });
});
