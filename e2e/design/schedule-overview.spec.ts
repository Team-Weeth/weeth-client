import { resolveClubId } from '../helpers';
import { expect, FIGMA_VIEWPORTS, test } from './design-helpers';

// Figma: 어드민 > 일정 모아보기
//   데스크톱 16084:100016 (1440×1080)
//   모바일 일반 일정 16127:98141 (375×812) / 모바일 세션 16131:99964 (375×1405)
// 세션 목록은 계정 데이터의 첫 카드만 비교한다. 일반 일정은 계정에 데이터가 없을 수 있어 응답을 대체한다.

test.describe.configure({ mode: 'serial' });

let clubId: string;

interface EventFixture {
  type: string;
  content: string;
  name: string;
}

function toMonthlyData(event: EventFixture) {
  return { eventCount: 1, sessionGroupCount: 0, schedules: [{ ...event, sessionStatus: null }] };
}

function toDetailData({ content, name, ...event }: EventFixture) {
  return { ...event, description: content, creatorName: name };
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({ storageState: 'e2e/.auth/user.json' });
  try {
    clubId = await resolveClubId(await context.newPage());
  } finally {
    await context.close();
  }
});

test.describe('일정 모아보기 — 데스크톱', () => {
  test.use(FIGMA_VIEWPORTS.desktop);

  test('모바일 트리 없이 기존 화면을 유지한다', async ({ page, design }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);

    // getByRole은 숨겨진 요소를 제외하므로, 모바일 트리가 숨겨졌다면 제목은 하나만 잡힌다.
    await expect(page.getByRole('heading', { name: '일정 모아보기', level: 1 })).toHaveCount(1);
    await expect(page.getByRole('tablist', { name: '일정 유형' })).toBeHidden();
    await expect(page.getByRole('button', { name: /세션 생성|일정 생성/ })).toBeVisible();

    // Figma 16084:100404 — 검색바 492×48, 흰 배경, radius 8, padding 12/16, 아이콘 24 + gap 10, Body1 14/22
    const searchInput = page.getByPlaceholder('검색어를 입력하세요').locator('visible=true');
    const searchBox = searchInput.locator('..');
    await design.check('검색바', searchBox, {
      width: 492,
      height: 48,
      borderRadius: 8,
      paddingTop: 12,
      paddingLeft: 16,
      columnGap: 10,
      backgroundColor: 'var(--color-container-neutral)',
    });
    await design.check('검색바 아이콘', searchBox.locator('img, svg, span').first(), {
      width: 24,
      height: 24,
    });
    await design.check('검색바 입력', searchInput, {
      fontSize: 14,
      lineHeight: 22,
    });
    await design.screenshot('desktop-search', searchBox);
    // 데스크톱 수치 검사는 WTH-65에서 확정된 화면이라 회귀 확인용 스크린샷만 남긴다.
    await design.screenshot('desktop');
  });
});

test.describe('일정 모아보기 — 태블릿 최소 폭', () => {
  test.use({
    viewport: { width: 696, height: 1024 },
  });

  test('검색창이 줄어들어 생성 버튼 전체가 카드 안에 보인다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);
    const createButton = page.getByRole('button', { name: '일정 생성' });
    await createButton.waitFor();

    const { button, card } = await createButton.evaluate((el) => {
      // 버튼 → 검색·버튼 행 → 메인 카드(overflow-hidden)
      const cardEl = el.parentElement?.parentElement as HTMLElement;
      const b = el.getBoundingClientRect();
      const c = cardEl.getBoundingClientRect();
      return {
        button: {
          left: Math.round(b.left),
          right: Math.round(b.right),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
        },
        card: {
          left: Math.round(c.left),
          right: Math.round(c.right),
          paddingRight: parseFloat(getComputedStyle(cardEl).paddingRight),
        },
      };
    });
    expect(button.right).toBeLessThanOrEqual(card.right - card.paddingRight);
    expect(button.scrollW).toBeLessThanOrEqual(button.clientW);
  });
});

test.describe('일정 모아보기 — 모바일 → 데스크톱 전환', () => {
  test.use(FIGMA_VIEWPORTS.mobile);

  test('모바일 폭에서 열고 넓혀도 PC 탭의 선택 칩이 보인다', async ({ page }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);
    // 하이드레이션이 끝난 뒤(탭 클릭이 반영된 뒤)에 넓혀야 모바일 폭에서 잰 값이 남는 상황이 재현된다.
    const mobileSessionTab = page.getByRole('tab', { name: /세션/ });
    await expect(async () => {
      await mobileSessionTab.click();
      await expect(mobileSessionTab).toHaveAttribute('aria-selected', 'true', { timeout: 1_000 });
    }).toPass();

    await page.setViewportSize({ width: 1440, height: 1024 });
    // PC 탭은 role=tab이 아닌 버튼이다. 선택 칩은 선택된 버튼과 같은 위치·너비로 다시 재야 한다.
    const desktopChip = page.getByRole('button', { name: /^세션 \d+$/ });
    await desktopChip.waitFor();
    await expect(async () => {
      const [chip, indicator] = await desktopChip.evaluate((el) => {
        const sibling = el.parentElement?.firstElementChild as HTMLElement;
        const a = el.getBoundingClientRect();
        const b = sibling.getBoundingClientRect();
        return [
          { x: Math.round(a.x), w: Math.round(a.width) },
          {
            x: Math.round(b.x),
            w: Math.round(b.width),
            opacity: getComputedStyle(sibling).opacity,
          },
        ];
      });
      expect(indicator.w).toBeGreaterThan(0);
      expect(indicator).toEqual({ ...chip, opacity: '1' });
    }).toPass({ timeout: 5_000 });
  });
});

test.describe('일정 모아보기 — 모바일', () => {
  test.use(FIGMA_VIEWPORTS.mobile);

  test('헤더·유형 탭·월 이동', async ({ page, design }) => {
    await page.goto(`/${clubId}/admin/schedule/overview`);

    const title = page.getByRole('heading', { name: '일정 모아보기' }).first();
    await design.check('제목', title, { fontSize: 18, lineHeight: 22, fontWeight: 600 });
    await design.check('뒤로 가기', page.getByRole('button', { name: '뒤로 가기' }).first(), {
      width: 32,
      height: 32,
      offsetLeft: 8,
    });
    await design.check('검색', page.getByRole('button', { name: '검색' }), {
      width: 32,
      height: 32,
      offsetRight: 8,
    });

    // PageNavigation_v4: 높이 40, padding 4/8, column, gap 4
    const navSpec = {
      height: 40,
      paddingTop: 4,
      paddingBottom: 4,
      paddingLeft: 8,
      paddingRight: 8,
      rowGap: 4,
    };
    const nav = title.locator('xpath=../../..'); // h1 → 제목 묶음 → 행 → 내비게이션
    await design.check('페이지 내비게이션', nav, { width: 375, ...navSpec });
    const tabs = page.getByRole('tablist', { name: '일정 유형' });
    await design.check('유형 탭', tabs, {
      width: 339,
      height: 54,
      borderRadius: 12,
      paddingLeft: 5,
      columnGap: 5,
      backgroundColor: 'var(--color-background)',
    });
    const selectedTab = tabs.getByRole('tab', { selected: true });
    await design.check('선택된 탭', selectedTab, {
      width: 162,
      height: 44,
      fontSize: 14,
      lineHeight: 20,
      color: 'var(--color-text-on-floating)',
    });
    // 선택 배경은 탭 사이를 미끄러지는 인디케이터 하나다 (Figma 16143:59925 Chip item).
    const indicator = page.getByTestId('filter-indicator');
    const indicatorSpec = {
      width: 162,
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      backgroundColor: 'var(--color-container-floating)',
    };
    await design.check('선택 인디케이터 (일반 일정)', indicator, {
      ...indicatorSpec,
      offsetLeft: 23,
    }); // 18 + 5
    await expect(async () => {
      await tabs.getByRole('tab', { name: /세션/ }).click();
      await expect(tabs.getByRole('tab', { name: /세션/ })).toHaveAttribute(
        'aria-selected',
        'true',
        {
          timeout: 1_000,
        },
      );
    }).toPass();
    await design.check('선택 인디케이터 (세션)', indicator, { ...indicatorSpec, offsetRight: 23 });
    await tabs.getByRole('tab', { name: /일반 일정/ }).click();
    await design.spacing(
      '유형 탭 → 월 이동',
      tabs,
      page.getByText(/^\d{2}년 \d{1,2}월$/).first(),
      { vertical: 20 }, // 탭 아래 8 + 월 이동 위 12
    );
    await design.screenshot('mobile-event');
  });

  test('일반 일정 목록', async ({ page, design }) => {
    // 계정에 일반 일정이 없어도 비교할 수 있도록 목록 조회(GET)만 시안과 같은 데이터로 바꾼다.
    // Figma 16131:99441 — 제목 "7기 1차 정기모임", 장소 "가천대 체육관"
    await page.route(/\/admin\/clubs\/[^/]+\/schedules\?/, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const schedules = Array.from({ length: 8 }, (_, i) => ({
        id: 900_000 + i,
        title: '7기 1차 정기모임',
        type: 'EVENT',
        start: `2026-06-${String(12 + i).padStart(2, '0')}T20:00:00`,
        end: `2026-06-${String(12 + i).padStart(2, '0')}T22:00:00`,
        location: '가천대 체육관',
        cardinal: 7,
        sessionStatus: null,
      }));
      const data = { eventCount: schedules.length, sessionGroupCount: 0, schedules };
      await route.fulfill({ json: { code: 200, message: 'OK', data } });
    });
    await page.goto(`/${clubId}/admin/schedule/overview?year=2026&month=6`);

    // 데스크톱 트리에도 숨겨진 '일정 내용'이 있어 모바일 표의 스크롤 영역을 기준으로 잡는다.
    const scroller = page.getByTestId('event-list-scroller');
    const list = scroller.locator('..');
    const item = list.getByRole('article').first();
    await item.waitFor();
    await expect(page.locator('text="26년 6월" >> visible=true')).toHaveCount(1);

    await design.check('목록 카드', list, { width: 339, borderRadius: 16, borderWidth: 1 });
    // 일정이 많으면 표가 남은 높이까지만 커지고, 아래 생성 바와 30px 띄운다.
    await design.spacing(
      '목록 카드 → 생성 바',
      list,
      page.getByRole('button', { name: '일정 생성' }),
      {
        vertical: 42, // 표 아래 30 + 생성 바 위 여백 12
      },
    );
    await design.check('목록 헤더', list.getByText('일정 내용'), {
      fontSize: 14,
      lineHeight: 18,
      color: 'var(--color-text-alternative)',
    });
    await design.check('목록 헤더 영역', list.getByText('일정 내용'), {
      height: 42,
      paddingLeft: 16,
      backgroundColor: 'var(--color-container-neutral-interaction)',
    });

    // Figma 16131:99441 (337×163, padding 16, grid 48px + 12 gap)
    await design.check('일정 항목', item, {
      height: 163,
      paddingTop: 16,
      paddingLeft: 16,
      columnGap: 12,
    });
    const dateColumn = item.getByText('12', { exact: true }).locator('..');
    await design.check('날짜 열', dateColumn, { width: 48 });
    await design.check('날짜 숫자', item.getByText('12', { exact: true }), {
      fontSize: 22,
      lineHeight: 28,
      fontWeight: 600,
    });
    await design.check('요일', dateColumn.locator('span').last(), { fontSize: 13, lineHeight: 18 });

    const title = item.getByRole('heading');
    await design.check('일정 제목', title, { fontSize: 14, lineHeight: 18, fontWeight: 600 });
    const typeTag = item.getByText('일반 일정', { exact: true });
    await design.check('유형 태그', typeTag, {
      height: 24,
      borderRadius: 8,
      fontSize: 12,
      color: 'var(--color-brand-primary)',
    });
    const dateTag = item.getByText(/오전|오후/);
    const locationTag = item.getByText('가천대 체육관');
    await design.check('일시 태그', dateTag, { height: 24, paddingLeft: 8, columnGap: 4 });
    await design.spacing('제목 줄 → 일시 태그', typeTag, dateTag, { vertical: 8 });
    await design.spacing('일시 태그 → 장소 태그', dateTag, locationTag, { vertical: 6 });

    const editButton = item.getByRole('button', { name: '수정' });
    const deleteButton = item.getByRole('button', { name: '삭제' });
    await design.spacing('장소 태그 → 버튼', locationTag, editButton, { vertical: 8 });
    await design.spacing('수정 → 삭제', editButton, deleteButton, { horizontal: 8 });
    await design.check('수정 버튼', editButton, {
      height: 36,
      borderRadius: 8,
      fontSize: 14,
      lineHeight: 20,
      backgroundColor: 'var(--color-button-neutral)',
    });
    await design.check('삭제 버튼', deleteButton, {
      height: 36,
      backgroundColor: 'var(--color-state-error)',
      color: 'var(--color-text-inverse)',
    });
    await design.screenshot('mobile-event-list');

    // Figma 16130:98447 — 하단 바 padding 12/18/40, 버튼 339×48 radius 12, default/Button1
    const createButton = page.getByRole('button', { name: '일정 생성' });
    await design.check('생성 버튼', createButton, {
      width: 339,
      height: 48,
      borderRadius: 12,
      offsetLeft: 18,
      offsetBottom: 40,
      fontSize: 16,
      lineHeight: 24,
      backgroundColor: 'var(--color-button-primary)',
    });

    // 표 안에서만 스크롤되고, 스크롤을 시작하면 상단 검색 바가 펼쳐진다.
    expect(await scroller.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await scroller.hover();
    await page.mouse.wheel(0, 200);
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0);

    // Figma 16136:103624 — 검색 바 x18, 298×36, radius 10 / 취소 오른쪽 18
    await design.check(
      '페이지 내비게이션 (검색)',
      page.getByRole('textbox', { name: '일정 검색' }).locator('xpath=../../..'),
      { width: 375, height: 40, paddingTop: 4, paddingLeft: 8, rowGap: 4 },
    );
    const searchInput = page.getByRole('textbox', { name: '일정 검색' });
    await expect(searchInput).toBeVisible();
    await expect(searchInput).not.toBeFocused();
    await design.check('검색 바', searchInput.locator('..'), {
      width: 298,
      height: 36,
      borderRadius: 10,
      offsetLeft: 18,
    });
    await design.check('취소', page.getByRole('button', { name: '취소' }), {
      offsetRight: 18,
      fontSize: 14,
      lineHeight: 22,
    });
    await design.check('목록 카드 (스크롤 후)', list, { borderWidth: 1 });
    await design.spacing('목록 카드 → 생성 바 (스크롤 후)', list, createButton, { vertical: 42 });
    await design.screenshot('mobile-event-scrolled');
  });

  for (const count of [0, 1, 2]) {
    test(`일반 일정이 ${count}개면 표가 내용 높이만큼만 차지한다`, async ({ page, design }) => {
      await page.route(/\/admin\/clubs\/[^/]+\/schedules\?/, (route) => {
        const schedules = Array.from({ length: count }, (_, i) => ({
          id: 900_000 + i,
          title: '7기 1차 정기모임',
          type: 'EVENT',
          start: `2026-06-${12 + i}T20:00:00`,
          end: `2026-06-${12 + i}T22:00:00`,
          location: '가천대 체육관',
          cardinal: 7,
          sessionStatus: null,
        }));
        const data = { eventCount: count, sessionGroupCount: 0, schedules };
        return route.fulfill({ json: { code: 200, message: 'OK', data } });
      });
      await page.goto(`/${clubId}/admin/schedule/overview?year=2026&month=6`);

      const scroller = page.getByTestId('event-list-scroller');
      const list = scroller.locator('..');
      await expect(list.getByRole('article')).toHaveCount(count);
      if (count === 0) await expect(list.getByText(/아직 등록된/)).toBeVisible();

      // 테두리 2 + 헤더 42 + 내용(빈 상태 188, 구분선 1을 포함한 일정 항목 163, 마지막 항목은 구분선 없음)
      const contentHeight = count === 0 ? 188 : 163 * count - 1;
      await design.check('목록 카드', list, { width: 339, height: 44 + contentHeight });
      expect(await scroller.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
      await design.check('생성 버튼', page.getByRole('button', { name: '일정 생성' }), {
        offsetBottom: 40,
      });
      await design.screenshot(`mobile-event-${count}`);
    });
  }

  test('세션 탭', async ({ page, design }) => {
    // 시안(16131:100135)과 같은 구성으로 세션 목록(GET)을 대체한다. 상태는 오늘 기준 날짜로 판정되므로
    // 날짜를 오늘에 맞춰 만든다: 반복 세션(종료·종료·진행 중·예정 회차), 단일 종료, 단일 예정, 긴 이름 반복 세션.
    // 상태 판정이 로컬 날짜 기준이라 `toISOString()`(UTC) 대신 로컬 연·월·일 사용
    const now = new Date();
    const day = (offset: number) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      const month = String(d.getMonth() + 1).padStart(2, '0');
      return `${d.getFullYear()}-${month}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const session = (id: number, title: string, offset: number, status: string) => ({
      id,
      cardinal: 7,
      title,
      start: `${day(offset)}T19:00:00`,
      end: `${day(offset)}T21:00:00`,
      status,
    });
    const sessions = [
      {
        groupId: 1,
        title: '7기 정기모임',
        recurrenceType: 'WEEKLY',
        recurrenceDescription: '매주 목요일 19시',
        startDate: day(-14),
        endDate: day(7),
        completedCount: 3,
        totalCount: 20,
        status: 'OPEN',
        sessions: [
          session(11, '1회차', -14, 'COMPLETED'),
          session(12, '2회차', -7, 'COMPLETED'),
          session(13, '3회차', 0, 'OPEN'),
          session(14, '4회차', 7, 'SCHEDULED'),
        ],
      },
      {
        groupId: null,
        title: '어떤 세션',
        recurrenceType: 'NONE',
        recurrenceDescription: null,
        startDate: day(-3),
        endDate: null,
        completedCount: 1,
        totalCount: 1,
        status: 'COMPLETED',
        sessions: [session(21, '어떤 세션', -3, 'COMPLETED')],
      },
      {
        groupId: null,
        title: '예정 세션',
        recurrenceType: 'NONE',
        recurrenceDescription: null,
        startDate: day(10),
        endDate: null,
        completedCount: 0,
        totalCount: 1,
        status: 'SCHEDULED',
        sessions: [session(31, '예정 세션', 10, 'SCHEDULED')],
      },
      {
        groupId: 4,
        title: '엄청나게 긴 세션 이름 엄청나게 긴 세션 이름',
        recurrenceType: 'WEEKLY',
        recurrenceDescription: '매주 목요일 19시',
        startDate: day(-30),
        endDate: day(-2),
        completedCount: 3,
        totalCount: 20,
        status: 'COMPLETED',
        sessions: [session(41, '1회차', -30, 'COMPLETED'), session(42, '2회차', -23, 'COMPLETED')],
      },
      {
        groupId: null,
        title: '반복 태그 없는 엄청나게 긴 단일 세션 이름입니다',
        recurrenceType: 'NONE',
        recurrenceDescription: null,
        startDate: day(12),
        endDate: null,
        completedCount: 0,
        totalCount: 1,
        status: 'SCHEDULED',
        sessions: [session(51, '긴 단일 세션', 12, 'SCHEDULED')],
      },
    ];
    await page.route('**/admin/clubs/*/sessions**', async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await route.fulfill({
        json: { code: 200, message: 'OK', data: { thisWeek: [], sessions } },
      });
    });
    await page.goto(`/${clubId}/admin/schedule/overview`);

    // 하이드레이션 전 클릭은 무시되므로 탭이 선택될 때까지 다시 누른다.
    const sessionTab = page.getByRole('tab', { name: /세션/ });
    await expect(async () => {
      await sessionTab.click();
      await expect(sessionTab).toHaveAttribute('aria-selected', 'true', { timeout: 1_000 });
    }).toPass();

    // Figma 16131:100127 — 339×64, padding 16/12, gap 8, default/Caption2
    const banner = page.getByText(/세션은 출석을 진행할 동아리의 공식 모임입니다/);
    await design.check('안내 배너 문구', banner, { fontSize: 12, lineHeight: 16, lines: 2 });
    await design.check('안내 배너', banner.locator('..'), {
      width: 339,
      height: 64,
      paddingTop: 16,
      paddingLeft: 12,
      columnGap: 8,
      borderRadius: 12,
      backgroundColor: 'var(--color-background)',
    });

    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(5);
    const repeatCard = cards.nth(0);
    await design.spacing('안내 배너 → 첫 카드', banner.locator('..'), repeatCard, { vertical: 12 });
    await design.spacing('카드 간격', repeatCard, cards.nth(1), { vertical: 12 });

    // 반복 세션 카드 — Figma 16131:100792
    await design.check('세션 카드', repeatCard, { width: 339, borderRadius: 16, borderWidth: 1 });
    const repeatTitle = repeatCard.getByRole('heading', { name: '7기 정기모임' });
    await design.check('세션 제목', repeatTitle, { fontSize: 14, lineHeight: 18, fontWeight: 600 });
    await design.check('반복 태그', repeatCard.getByText('반복', { exact: true }), {
      height: 24,
      fontSize: 12,
      color: 'var(--color-state-success)',
    });
    const dateRange = repeatCard.getByText(/~/);
    await design.check('기간', dateRange, {
      fontSize: 14,
      lineHeight: 22,
      color: 'var(--color-text-alternative)',
    });
    await design.spacing('제목 → 기간', repeatTitle, dateRange, { vertical: 5 }); // 제목 줄 24 안에서 3 + gap 2
    const editGroup = repeatCard.getByRole('button', { name: '7기 정기모임 수정' });
    await design.check('카드 수정 버튼', editGroup, { width: 24, height: 24, offsetRight: 34 }); // 18 + 카드 padding 16
    await design.spacing('상태 → 수정', repeatCard.getByText('진행 중').first(), editGroup, {
      horizontal: 12, // Figma 16132:101153 gap 12
    });

    const dl = repeatCard.locator('dl');
    // 서버 설명("매주 목요일 19시")은 쓰지 않고, 첫 회차(-14일) 요일과 실제 시간으로 보여준다.
    const firstWeekday = '일월화수목금토'[new Date(`${day(-14)}T12:00:00`).getDay()];
    await expect(dl.getByText(`매주 ${firstWeekday} · 19:00 - 21:00`)).toBeVisible();
    await design.check('정보 영역', dl, {
      width: 305,
      height: 60,
      borderRadius: 12,
      paddingTop: 12,
      paddingLeft: 12,
      columnGap: 12,
      backgroundColor: 'var(--color-background)',
    });
    await design.spacing('기간 → 정보 영역', dateRange, dl, { vertical: 12 });
    await design.check('정보 항목명', dl.getByText('반복 · 시간'), {
      fontSize: 12,
      lineHeight: 16,
      color: 'var(--color-text-alternative)',
    });
    await design.check('정보 값', dl.getByText('3 / 20회'), {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: 600,
      paddingTop: 4,
      color: 'var(--color-text-normal)',
    });

    const toggle = repeatCard.getByRole('button', { name: '회차 접기' });
    await design.check('회차 접기', toggle, {
      height: 30,
      paddingTop: 12,
      fontSize: 13,
      lineHeight: 18,
    });

    // 회차 목록 — Figma 16131:100818 (padding 0/16, 행 border-b)
    const childList = repeatCard.getByRole('list');
    await design.check('회차 목록', childList, {
      width: 337,
      paddingLeft: 16,
      backgroundColor: 'var(--color-background)',
    });
    const rows = childList.getByRole('listitem');
    await design.check('회차 행 (출석 관리 있음)', rows.nth(0), {
      height: 101,
      paddingTop: 12,
      columnGap: 12,
    });
    await design.check('회차 행 (예정)', rows.nth(3), { height: 65 });
    await design.check('회차 제목', rows.nth(0).getByText('1회차'), {
      fontSize: 14,
      lineHeight: 22,
    });
    await design.check('회차 일시', rows.nth(0).getByText(/·/), { fontSize: 12, lineHeight: 16 });
    const childLink = rows.nth(0).getByRole('link', { name: '출석 관리' });
    await design.check('회차 출석 관리', childLink, {
      height: 36,
      fontSize: 14,
      lineHeight: 20,
      color: 'var(--color-text-alternative)',
    });
    await design.check(
      '진행 중 회차 출석 관리',
      rows.nth(2).getByRole('link', { name: '출석 관리' }),
      {
        color: 'var(--color-brand-primary)',
      },
    );
    await expect(rows.nth(3).getByRole('link', { name: '출석 관리' })).toHaveCount(0);

    // 단일 세션 — 종료는 출석 관리 링크를 오른쪽에, 예정은 링크 없음 (16131:100211 / 16149:105063)
    const singleCard = cards.nth(1);
    await design.check('단일 세션 카드', singleCard, { height: 192 });
    await design.check('단일 세션 출석 관리', singleCard.getByRole('link', { name: '출석 관리' }), {
      height: 36,
      offsetRight: 34,
    });
    await design.check('예정 단일 세션 카드', cards.nth(2), { height: 148 });
    await expect(cards.nth(2).getByRole('link', { name: '출석 관리' })).toHaveCount(0);

    // 긴 이름 — 상태 칩 앞에서 말줄임 (16131:100238 주석)
    // 긴 이름은 상태 칩 앞 16px 여백을 남기고 말줄임한다. 반복 태그가 있으면 태그가 제목 뒤에 붙는다.
    const isTruncated = (el: Element) =>
      getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth;
    const longRepeat = cards.nth(3);
    expect(await longRepeat.getByRole('heading').evaluate(isTruncated)).toBe(true);
    await design.spacing(
      '긴 이름(반복) 반복 태그 → 상태 칩',
      longRepeat.getByText('반복', { exact: true }),
      longRepeat.getByText('종료', { exact: true }).first(),
      { horizontal: 16 },
    );
    const longSingle = cards.nth(4);
    expect(await longSingle.getByRole('heading').evaluate(isTruncated)).toBe(true);
    await design.spacing(
      '긴 이름(단일) 제목 → 상태 칩',
      longSingle.getByRole('heading'),
      longSingle.getByText('예정', { exact: true }),
      { horizontal: 16 },
    );
    await cards.nth(3).getByRole('button', { name: '회차 접기' }).click();
    await design.check('접힌 반복 세션 카드', cards.nth(3), { height: 184 });

    await design.check('세션 생성 버튼', page.getByRole('button', { name: '세션 생성' }), {
      width: 339,
      height: 48,
      offsetBottom: 40,
    });
    await design.screenshot('mobile-session');
  });

  test('360px에서 가로 스크롤이 없다', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/${clubId}/admin/schedule/overview`);
    await page.getByRole('heading', { name: '일정 모아보기' }).first().waitFor();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });
});

test.describe('일정 모아보기 — 모바일 수정 페이지', () => {
  test.use(FIGMA_VIEWPORTS.mobile);

  // Figma 16148:103709 (일반 일정 수정) / 16149:104092 (세션 수정)
  const EVENT = {
    id: 910_001,
    title: '중간고사 기간',
    type: 'EVENT',
    start: '2026-07-18T00:00:00',
    end: '2026-07-23T23:59:00',
    location: '가천관 123호',
    cardinal: 7,
    content: '',
    name: '관리자',
    createdAt: '2026-07-01T00:00:00',
    modifiedAt: '2026-07-01T00:00:00',
  };

  test.beforeEach(async ({ page }) => {
    // 수정·삭제 요청은 서버로 보내지 않는다.
    await page.route('**/clubs/**', async (route) => {
      if (route.request().method() === 'GET') return route.fallback();
      await route.fulfill({ json: { code: 200, message: 'OK', data: null } });
    });
    await page.route(/\/admin\/clubs\/[^/]+\/schedules\?/, (route) =>
      route.request().method() !== 'GET'
        ? route.fallback()
        : route.fulfill({ json: { code: 200, message: 'OK', data: toMonthlyData(EVENT) } }),
    );
    await page.route(new RegExp(`/admin/clubs/[^/]+/schedules/${EVENT.id}\?`), (route) =>
      route.request().method() !== 'GET'
        ? route.fallback()
        : route.fulfill({ json: { code: 200, message: 'OK', data: toDetailData(EVENT) } }),
    );
  });

  // 폼 라벨이 htmlFor로 입력과 연결돼 있지 않아 getByLabel 대신 라벨이 속한 필드 안의 입력을 찾는다.
  function fieldInput(page: import('@playwright/test').Page, label: string) {
    return page
      .getByText(label, { exact: true })
      .locator('xpath=ancestor::div[contains(@class,"flex-col")][1]')
      .locator('input, textarea')
      .first();
  }

  async function openEventEdit(page: import('@playwright/test').Page) {
    await page.goto(`/${clubId}/admin/schedule/overview?year=2026&month=7`);
    const editButton = page.getByRole('article').getByRole('button', { name: '수정' });
    const heading = page.getByRole('heading', { name: '일반 일정 수정' });
    await expect(async () => {
      await editButton.click();
      await expect(heading).toBeVisible({ timeout: 1_000 });
    }).toPass();
    return heading;
  }

  test('일반 일정 수정 페이지', async ({ page, design }) => {
    const heading = await openEventEdit(page);
    await expect(page.getByRole('tablist', { name: '일정 유형' })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const nav = heading.locator('xpath=../../..');
    await design.check('페이지 내비게이션', nav, {
      width: 375,
      height: 40,
      paddingTop: 4,
      paddingLeft: 8,
      rowGap: 4,
    });
    await design.check('제목', heading, { fontSize: 18, lineHeight: 22, fontWeight: 600 });
    // button-onlyIcon 30×30, radius 10, button/neutral (16149:104201)
    await design.check('더보기', page.getByRole('button', { name: '더보기' }), {
      width: 30,
      height: 30,
      borderRadius: 10,
      offsetRight: 8,
      backgroundColor: 'var(--color-button-neutral)',
    });

    // (NEW) textfield — 라벨 14/18 padding 8/4, 입력 48 radius 8 padding 16, container/neutral-interaction
    const titleInput = fieldInput(page, '일정 제목');
    await design.check('제목 입력', titleInput, {
      width: 339,
      height: 48,
      borderRadius: 8,
      paddingLeft: 16,
      offsetLeft: 18,
      fontSize: 14,
      lineHeight: 22,
      backgroundColor: 'var(--color-container-neutral-interaction)',
    });
    const titleLabel = page.getByText('일정 제목', { exact: true });
    await design.check('필드 라벨', titleLabel, { fontSize: 14, lineHeight: 18, fontWeight: 600 });
    await design.spacing('헤더 → 첫 라벨', nav, titleLabel, { vertical: 12 + 8 + 8 }); // 헤더 묶음 pb 12 + Section pt 8 + 라벨 padding 8
    await design.spacing('제목 라벨 → 입력', titleLabel, titleInput, { vertical: 8 });
    await design.spacing('제목 입력 → 글자 수', titleInput, page.getByText('7/30'), {
      vertical: 8,
    });
    await design.spacing(
      '글자 수 → 시작 일자 라벨',
      page.getByText('7/30'),
      page.getByText('시작 일자'),
      {
        vertical: 16 + 6, // 필드 간격 16 + 라벨 위 6
      },
    );
    await design.spacing('제목 입력 → 시작 일자 라벨', titleInput, page.getByText('시작 일자'), {
      vertical: 8 + 16 + 16 + 6, // 카운터 위 8 + 카운터 16 + 필드 간격 16 + 라벨 위 6
    });
    // Frame 1000006753: 시작·종료 일자 묶음 사이 16, 날짜 칸 120×40 (16148:103730)
    const startDateBox = page
      .getByText('시작 일자')
      .locator('xpath=../..')
      .getByRole('button')
      .first();
    await design.check('날짜 칸', startDateBox, { width: 120, height: 40, borderRadius: 8 });
    await design.spacing(
      '시작 일자 칸 → 종료 일자 라벨',
      startDateBox,
      page.getByText('종료 일자'),
      {
        vertical: 16 + 6,
      },
    );
    await design.check('장소 입력', fieldInput(page, '모임 장소 (선택)'), {
      height: 48,
      backgroundColor: 'var(--color-container-neutral-interaction)',
    });
    await design.check('설명 입력', page.getByPlaceholder('일정에 대한 설명을 입력해 주세요'), {
      width: 339,
      height: 150,
      backgroundColor: 'var(--color-container-neutral-interaction)',
    });

    // 하단 바 — 16148:103749 padding 12/18/40, 버튼 339×48
    await design.check('저장', page.getByRole('button', { name: '저장' }), {
      width: 339,
      height: 48,
      borderRadius: 12,
      offsetLeft: 18,
      offsetBottom: 40,
      fontSize: 16,
      lineHeight: 24,
    });
    await design.screenshot('mobile-event-edit');

    // 더보기 → 삭제하기 (16149:104197, 16px state/error)
    await page.getByRole('button', { name: '더보기' }).click();
    const deleteItem = page.getByRole('menuitem', { name: '삭제하기' });
    await design.check('삭제하기', deleteItem, { color: 'var(--color-state-error)' });
    await design.screenshot('mobile-event-edit-menu');
  });

  test('변경 후 뒤로 가기는 폐기 확인을 띄우고, 폐기하면 목록으로 돌아간다', async ({ page }) => {
    await openEventEdit(page);

    await page.getByRole('button', { name: '뒤로 가기' }).click();
    await expect(page.getByRole('tablist', { name: '일정 유형' })).toBeVisible();

    await openEventEdit(page);
    const titleInput = fieldInput(page, '일정 제목');
    await expect(async () => {
      await titleInput.fill('');
      await titleInput.fill('기말고사 기간');
      await expect(titleInput).toHaveValue('기말고사 기간', { timeout: 1_000 });
    }).toPass();

    await page.getByRole('button', { name: '뒤로 가기' }).click();
    await expect(page.getByText('변경사항을 폐기할까요?')).toBeVisible();
    await page.getByRole('button', { name: '변경사항 폐기' }).click();
    await expect(page.getByRole('tablist', { name: '일정 유형' })).toBeVisible();
  });

  test('수정 중 폭이 넓어져도 입력값과 수정 페이지를 유지하고, 닫으면 PC 목록을 보여준다', async ({
    page,
  }) => {
    const heading = await openEventEdit(page);
    const titleInput = fieldInput(page, '일정 제목');
    await titleInput.fill('기말고사 기간');

    await page.setViewportSize({ width: 1440, height: 1024 });
    await expect(heading).toBeVisible();
    await expect(titleInput).toHaveValue('기말고사 기간');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '일정 모아보기' })).toHaveCount(0);

    await page.getByRole('button', { name: '뒤로 가기' }).click();
    await page.getByRole('button', { name: '변경사항 폐기' }).click();
    await expect(page.getByRole('heading', { name: '일정 모아보기' })).toBeVisible();

    await page.getByRole('button', { name: '수정' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('세션 수정 페이지 — 기수·반복 설정 칸을 숨긴다', async ({ page, design }) => {
    const sessions = [
      {
        groupId: 77,
        title: '7기 정기 모임',
        recurrenceType: 'WEEKLY',
        recurrenceDescription: '매주 목요일 19시',
        startDate: '2026-07-02',
        endDate: '2026-07-30',
        completedCount: 0,
        totalCount: 5,
        status: 'SCHEDULED',
        sessions: [
          {
            id: 920_001,
            cardinal: 7,
            title: '1회차',
            start: '2026-07-02T19:00:00',
            end: '2026-07-02T21:00:00',
            status: 'SCHEDULED',
          },
        ],
      },
    ];
    await page.route('**/admin/clubs/*/sessions**', (route) =>
      route.request().method() !== 'GET'
        ? route.fallback()
        : route.fulfill({ json: { code: 200, message: 'OK', data: { thisWeek: [], sessions } } }),
    );
    await page.route(/\/admin\/clubs\/[^/]+\/schedules\/920001\?/, (route) =>
      route.request().method() !== 'GET'
        ? route.fallback()
        : route.fulfill({
            json: {
              code: 200,
              message: 'OK',
              data: {
                ...toDetailData(EVENT),
                id: 920_001,
                type: 'SESSION',
                title: '7기 정기 모임',
                start: '2026-07-02T19:00:00',
                end: '2026-07-02T21:00:00',
              },
            },
          }),
    );

    await page.goto(`/${clubId}/admin/schedule/overview`);
    const sessionTab = page.getByRole('tab', { name: /세션/ });
    await expect(async () => {
      await sessionTab.click();
      await expect(sessionTab).toHaveAttribute('aria-selected', 'true', { timeout: 1_000 });
    }).toPass();
    await page.getByRole('button', { name: '7기 정기 모임 수정' }).click();
    await expect(page.getByRole('heading', { name: '세션 수정' })).toBeVisible();

    // 서버가 기수·반복 변경을 받기 전까지 두 칸은 숨김 (SESSION_OPTION_EDIT_ENABLED)
    await expect(page.getByRole('button', { name: '기수 7기', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '반복 설정 매주', exact: true })).toHaveCount(0);
    await design.check('세션 저장', page.getByRole('button', { name: '저장' }), {
      width: 339,
      height: 48,
      offsetBottom: 40,
    });
    await design.screenshot('mobile-session-edit');
  });
});

test.describe('일정 모아보기 — 데스크톱 수정', () => {
  test.use(FIGMA_VIEWPORTS.desktop);

  test('PC에서는 수정이 여전히 모달로 열린다', async ({ page }) => {
    const event = {
      id: 910_002,
      title: '중간고사 기간',
      type: 'EVENT',
      start: '2026-07-18T00:00:00',
      end: '2026-07-23T23:59:00',
      location: '가천관 123호',
      cardinal: 7,
      content: '',
      name: '관리자',
      createdAt: '2026-07-01T00:00:00',
      modifiedAt: '2026-07-01T00:00:00',
    };
    await page.route(/\/admin\/clubs\/[^/]+\/schedules\?/, (route) =>
      route.fulfill({ json: { code: 200, message: 'OK', data: toMonthlyData(event) } }),
    );
    await page.route(new RegExp(`/admin/clubs/[^/]+/schedules/${event.id}\?`), (route) =>
      route.fulfill({ json: { code: 200, message: 'OK', data: toDetailData(event) } }),
    );
    await page.goto(`/${clubId}/admin/schedule/overview?year=2026&month=7`);
    const dialog = page.getByRole('dialog');
    // 이미 열린 모달 뒤의 버튼은 누를 수 없으므로, 첫 컴파일로 늦게 떠도 다시 누르지 않도록 확인 후 클릭
    await expect(async () => {
      if (!(await dialog.isVisible())) {
        await page.getByRole('button', { name: '수정' }).click({ timeout: 1_000 });
      }
      await expect(dialog).toBeVisible({ timeout: 3_000 });
    }).toPass();
    await expect(dialog.getByRole('heading', { name: '일반 일정 수정' })).toBeVisible();

    // 모달로 시작한 수정은 폭이 좁아져도 모달과 입력값 유지
    const titleInput = dialog.getByRole('textbox').first();
    await titleInput.fill('기말고사 기간');
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(dialog).toBeVisible();
    await expect(titleInput).toHaveValue('기말고사 기간');
  });
});
