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

test.describe('세션 생성 모달 반복 설정 투어 — 데스크톱', () => {
  test.skip(({ isMobile }) => isMobile, '데스크톱·태블릿 전용 투어');

  const RECURRENCE_TITLE = '반복 정기모임(세션) 만들기';

  async function openOverview(page: Page) {
    await page.goto(`/${clubId}/admin/schedule/overview`);
    // 페이지 투어가 먼저 떠서 화면 조작을 막으므로 건너뛰고 시작
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '건너뛰기', exact: true }).click();
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeHidden();
  }

  test('투어 중에는 반복 설정을 막고, 키보드로 끝내면 모달을 유지한 채 다시 쓸 수 있다', async ({
    page,
  }) => {
    await openOverview(page);
    await page.getByRole('button', { name: /^세션\s*\d+$/ }).click();
    await page.getByRole('button', { name: '세션 생성', exact: true }).click();

    const dialog = page.getByRole('dialog', { name: '일정 생성' });
    const recurrence = page
      .locator('[data-tour="admin-session-recurrence.recurrence"]')
      .getByRole('button');
    await expect(tourTitle(page, RECURRENCE_TITLE)).toBeVisible({ timeout: 10_000 });

    const box = await recurrence.boundingBox();
    if (!box) throw new Error('반복 설정 버튼이 화면에 없음');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('menu')).toBeHidden();

    // 스포트라이트 클릭으로 투어가 닫히지 않았는지 확인한 뒤 키보드로 완료
    const done = page.getByRole('button', { name: '시작하기', exact: true });
    await expect(done).toBeVisible();
    for (let i = 0; i < 4; i += 1) {
      if (await done.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(done).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(tourTitle(page, RECURRENCE_TITLE)).toBeHidden();
    await expect(dialog).toBeVisible();
    await recurrence.click();
    await expect(page.getByRole('menu')).toBeVisible();
  });

  test('일반 일정 생성 모달에서는 뜨지 않는다', async ({ page }) => {
    await openOverview(page);
    await page.getByRole('button', { name: '일정 생성', exact: true }).click();
    await expect(page.getByRole('dialog', { name: '일정 생성' })).toBeVisible();

    // 투어 시작 지연(startDelayMs 600)보다 충분히 기다린 뒤 확인
    await page.waitForTimeout(2_000);
    await expect(tourTitle(page, RECURRENCE_TITLE)).toBeHidden();
  });
});

test.describe('어드민 일정 투어 — 모바일', () => {
  test.skip(({ isMobile }) => !isMobile, '모바일 뷰포트 전용');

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
    await expect(page.locator('[data-tour="admin-schedule-mobile.calendar"]')).toBeVisible({
      timeout: 15_000,
    });
    // 투어 시작 지연(startDelayMs 600)보다 충분히 기다린 뒤 확인
    await page.waitForTimeout(2_000);
    await expect(tourTitle(page, '일정 만들기')).toBeHidden();
  });

  test('모아보기 투어를 마친 뒤 세션 생성 페이지에서 반복 설정 투어가 뜬다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);

    await expect(tourTitle(page, '일정 종류별로 관리')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await expect(tourTitle(page, '일정 찾기')).toBeVisible();
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await expect(tourTitle(page, '일정 찾기')).toBeHidden();

    await page.getByRole('tab', { name: /^세션/ }).click();
    await page.getByRole('button', { name: '세션 생성', exact: true }).click();
    await expect(tourTitle(page, '반복 정기모임(세션) 만들기')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-tour="admin-session-recurrence.recurrence"]')).toBeInViewport({
      ratio: 1,
    });
    await page.getByRole('button', { name: '시작하기', exact: true }).click();

    await expect(page.getByRole('region', { name: '세션 생성' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: '일정 생성' })).toHaveCount(0);
    await page.getByRole('button', { name: '뒤로 가기', exact: true }).click();
    await expect(page.getByRole('tab', { name: /^세션/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('투어 도중 일반 일정 생성 페이지를 열면 투어를 멈췄다가 돌아오면 이어서 보여준다', async ({
    page,
  }) => {
    await page.goto(`/${clubId}/admin/schedule`);
    await expect(tourTitle(page, '일정 만들기')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '일정 생성', exact: true }).click();
    await page.getByRole('button', { name: '일반 일정', exact: true }).click();
    await expect(page.getByRole('region', { name: '일반 일정 생성' })).toBeVisible();

    // 투어 시작 지연(startDelayMs 600)보다 충분히 기다린 뒤 확인
    await page.waitForTimeout(2_000);
    await expect(tourTitle(page, '일정 만들기')).toBeHidden();
    await expect(tourTitle(page, '반복 정기모임(세션) 만들기')).toBeHidden();

    await page.getByRole('button', { name: '뒤로 가기', exact: true }).click();
    await expect(tourTitle(page, '일정 만들기')).toBeVisible({ timeout: 10_000 });
  });

  test('투어가 뜨기 전에 수정 페이지를 열면 투어를 보류하고 돌아오면 보여준다', async ({
    page,
  }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`, { waitUntil: 'commit' });
    const edit = page.getByRole('article').getByRole('button', { name: '수정' }).first();
    // 데이터가 오기 전에도 빈 목록 문구가 잠깐 보이므로 버튼이 나타나는지로 일정 유무 판단
    const hasSchedule = await edit.waitFor({ timeout: 15_000 }).then(
      () => true,
      () => false,
    );
    test.skip(!hasSchedule, '이번 달 일반 일정이 없으면 확인 불가');
    // 투어 오버레이가 뜨는 시점과 무관하게 누르도록 DOM 클릭 사용
    await edit.evaluate((element: HTMLElement) => element.click());

    await expect(page.getByRole('region', { name: '일반 일정 수정' })).toBeVisible();
    // 투어 시작 지연(startDelayMs 600)보다 충분히 기다린 뒤 확인
    await page.waitForTimeout(2_000);
    await expect(page.locator('.react-joyride__overlay')).toHaveCount(0);

    await page.getByRole('button', { name: '뒤로 가기', exact: true }).click();
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeVisible({ timeout: 10_000 });
  });

  test('검색 안내 중에 검색 아이콘을 눌러도 검색창으로 바뀌지 않는다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);
    await expect(tourTitle(page, '일정 종류별로 관리')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '다음', exact: true }).click();
    await expect(tourTitle(page, '일정 찾기')).toBeVisible();

    const target = page.locator('[data-tour="admin-schedule-overview-mobile.search"]');
    const box = await target.boundingBox();
    if (!box) throw new Error('검색 버튼이 화면에 없음');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

    await expect(target).toBeVisible();
    await expect(tourTitle(page, '일정 찾기')).toBeVisible();
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await target.click();
    await expect(page.getByRole('textbox', { name: '일정 검색' })).toBeVisible();
  });
});
