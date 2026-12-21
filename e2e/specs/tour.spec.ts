import { test, expect, type Page } from '@playwright/test';

import { resolveClubId } from '../helpers';

/**
 * 전제 조건:
 * - DEV_ACCESS_TOKEN 계정이 해당 동아리의 운영진(어드민 페이지 접근 가능)이어야 한다.
 * - 투어를 본 기록은 localStorage(`weeth-tour`)에 남으므로, 테스트마다 새 컨텍스트에서 시작한다.
 */
test.describe.configure({ mode: 'serial' });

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

// 투어 종료일(expiresAt)이 지난 뒤에도 노출 동작을 검증하도록 종료일 이전 시각으로 고정
test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-12-21T12:00:00+09:00'));
});

function tourTitle(page: Page, title: string) {
  return page.getByText(title, { exact: true });
}

test.describe('어드민 일정 투어 — 데스크톱', () => {
  test.skip(({ isMobile }) => isMobile, '데스크톱·태블릿 전용 투어');

  test('일정 관리 투어를 끝까지 진행하면 새로고침 후 다시 뜨지 않는다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule`);

    await expect(tourTitle(page, '일정 만들기')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await expect(tourTitle(page, '한눈에 보는 이번 달')).toBeVisible();
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await expect(tourTitle(page, '목록으로 관리하기')).toBeVisible();
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await expect(tourTitle(page, '목록으로 관리하기')).toBeHidden();

    await page.reload();
    await expect(page.locator('[data-tour="admin-schedule.calendar"]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(tourTitle(page, '일정 만들기')).toBeHidden();
  });

  test('일정 모아보기 투어를 건너뛰면 새로고침 후 다시 뜨지 않는다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);

    await expect(tourTitle(page, '일정 종류별로 관리')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '건너뛰기', exact: true }).click();
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeHidden();

    await page.reload();
    await expect(page.locator('[data-tour="admin-schedule-overview.type-tabs"]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeHidden();
  });
});

test.describe('어드민 일정 투어 — 모바일', () => {
  test.skip(({ isMobile }) => !isMobile, '모바일 뷰포트 전용');

  test('모바일에서는 일정 관리 투어가 뜨지 않는다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule`);
    // 투어 시작 지연(startDelayMs 600)보다 충분히 기다린 뒤 확인
    await page.waitForTimeout(2_000);
    await expect(tourTitle(page, '일정 만들기')).toBeHidden();
  });
});
