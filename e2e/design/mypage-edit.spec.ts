import type { Page } from '@playwright/test';
import { resolveClubId } from '../helpers';
import { expect, test } from './design-helpers';

// Figma: v4 2026 유저 > 🟢 My > 내 정보 수정 (WTH-126 B안, 1440×1813)
// - 여러 동아리에서 같은 프로필 사용: 17015:31840
// - 이 동아리에만 적용: 17311:220281
// 프로필 공유 여부와 입력값이 계정 데이터에 좌우되지 않도록 마이페이지 조회 응답을 대체한다.

const CLUB_NAME = '가천대 검도부';
const OTHER_CLUB_NAME = '가천대 테니스부';
const PROFILE_ID = 9001;

async function stubMyPage(page: Page, clubId: string, { shared }: { shared: boolean }) {
  const usingClubs = [
    { clubId, name: CLUB_NAME },
    ...(shared ? [{ clubId: 'other-club', name: OTHER_CLUB_NAME }] : []),
  ];
  const profile = {
    profileId: PROFILE_ID,
    name: '위드',
    profileImageUrl: null,
    headerImageUrl: null,
    bio: '',
  };

  await page.route(new RegExp(`/clubs/${clubId}/users/me/mypage(\\?|$)`), (route) =>
    route.fulfill({
      json: {
        code: 200,
        message: '',
        data: {
          user: {
            name: '김위드',
            tel: '01012341234',
            email: 'weeth@example.com',
            school: '가천대학교',
            department: '소프트웨어학과',
            studentId: '202312345',
            telPublic: true,
            emailPublic: true,
            studentInfoPublic: true,
          },
          stats: { postCount: 0, attendedSessionCount: 0, penaltyCount: 0 },
          usingProfiles: [{ ...profile, clubs: usingClubs }],
          currentProfile: profile,
          position: null,
        },
      },
    }),
  );
  await page.route(/\/users\/me\/profiles(\?|$)/, (route) =>
    route.fulfill({
      json: { code: 200, message: '', data: { profiles: [{ ...profile, usingClubs }] } },
    }),
  );
  await page.route(/\/clubs(\?|$)/, (route) =>
    route.fulfill({
      json: {
        code: 200,
        message: '',
        data: [
          {
            id: clubId,
            name: CLUB_NAME,
            schoolName: '가천대학교',
            description: '',
            profileImageUrl: null,
            memberCount: 10,
            cardinals: [1],
            memberRole: 'USER',
            memberStatus: 'ACTIVE',
          },
        ],
      },
    }),
  );
}

test.describe('내 정보 수정 — 데스크톱', () => {
  test.use({ viewport: { width: 1440, height: 1813 } });
  test.describe.configure({ timeout: 90_000 });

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

  test('여러 동아리에서 같은 프로필을 쓸 때 (17015:31840)', async ({ page, design }) => {
    await stubMyPage(page, clubId, { shared: true });
    await page.goto(`/${clubId}/mypage/edit`);

    const pageTitle = page.getByRole('heading', { level: 1, name: '내 정보 수정' });
    const profileTitle = page.getByRole('heading', { name: `${CLUB_NAME} 프로필` });
    const profileCard = profileTitle.locator('xpath=ancestor::section[1]');
    await expect(profileTitle).toBeVisible();

    await design.spacing('페이지 제목 → 프로필 카드', pageTitle, profileCard, { vertical: 16 });

    // 프로필 카드 (17012:108027): padding 24, radius/lg, container/neutral
    await design.check('프로필 카드', profileCard, {
      paddingTop: 24,
      paddingLeft: 24,
      paddingBottom: 24,
      borderRadius: 16,
      rowGap: 16,
      backgroundColor: 'var(--color-container-neutral)',
    });
    // 제목 (17012:108032): default/Sub1
    await design.check('프로필 제목', profileTitle, {
      fontSize: 18,
      lineHeight: 22,
      fontWeight: 600,
      color: 'var(--color-text-normal)',
    });
    // 적용 범위 태그 (17012:108081)
    const scopeTag = profileCard.getByText(`${CLUB_NAME} · ${OTHER_CLUB_NAME}에 적용`);
    await design.check('프로필 적용 범위 태그', scopeTag, {
      height: 24,
      paddingLeft: 8,
      paddingRight: 8,
      borderRadius: 5,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: 600,
      color: 'var(--color-brand-primary)',
    });
    const description = profileCard.getByText(
      `여기서 고치면 ${OTHER_CLUB_NAME} 프로필도 함께 바뀌어요.`,
    );
    // 설명 (17012:108086): default/Caption2
    await design.check('프로필 설명', description, {
      fontSize: 12,
      lineHeight: 16,
      // typo-caption2는 --font-weight-medium(500)이다. Figma Caption2(400)와 다른 토큰 단위 차이
      fontWeight: 500,
      color: 'var(--color-text-alternative)',
      lines: 1,
    });
    await design.spacing('제목 줄 → 설명', profileTitle, description, { vertical: 8 });

    // 배경 (17012:108038): 640×130, radius/lg. Figma의 1px 테두리는 이미지가 덮어 보이지 않아 코드에서 뺐다
    const bannerButton = profileCard.getByRole('button', { name: '배너 변경' });
    const banner = bannerButton.locator(
      'xpath=ancestor::div[contains(@class,"overflow-hidden")][1]',
    );
    await design.spacing('설명 → 배경', description, banner, { vertical: 16 });
    await design.check('배경', banner, {
      width: 640,
      height: 130,
      borderRadius: 16,
    });
    // 배경 카메라 버튼 (17012:108040): 오른쪽 위 12px
    await design.check('배경 카메라 버튼', bannerButton, { width: 24, height: 24 });

    // 프로필 사진 (17012:108042): 100px, 배경 왼쪽에서 20px, 배경 아래 끝에서 40px 겹침
    const avatar = profileCard
      .getByRole('button', { name: '프로필 이미지 수정' })
      .locator('xpath=ancestor::div[contains(@class,"inline-block")][1]');
    await design.check('프로필 사진', avatar, { width: 100, height: 100 });
    const [bannerBox, avatarBox] = await Promise.all([banner.boundingBox(), avatar.boundingBox()]);
    expect.soft(Math.round(avatarBox!.x - bannerBox!.x), '사진 왼쪽 여백').toBe(20);
    expect
      .soft(
        Math.round(bannerBox!.y + bannerBox!.height - avatarBox!.y),
        '사진이 배경과 겹치는 높이',
      )
      .toBe(40);

    // 텍스트 필드 (17311:219821): 라벨 caption1, 입력칸 48px, 카운터 caption2
    const nameInput = profileCard.getByRole('textbox', { name: '이름' });
    await design.spacing(
      '사진 → 이름 라벨',
      avatar,
      profileCard.getByText('이름', { exact: true }),
      {
        vertical: 24,
      },
    );
    await design.check('이름 라벨', profileCard.getByText('이름', { exact: true }), {
      fontSize: 12,
      lineHeight: 16,
      fontWeight: 600,
      color: 'var(--color-text-alternative)',
    });
    await design.spacing(
      '이름 라벨 → 입력칸',
      profileCard.getByText('이름', { exact: true }),
      nameInput,
      {
        vertical: 8,
      },
    );
    await design.check('이름 입력칸', nameInput, {
      width: 640,
      height: 48,
      paddingLeft: 12,
      borderRadius: 12,
      fontSize: 16,
      lineHeight: 24,
      // --body1-weight가 Figma(400)와 달리 470이다 (알려진 의도적 차이)
      fontWeight: 470,
      backgroundColor: 'var(--color-container-neutral-alternative)',
    });
    const nameCounter = profileCard.getByText('2/20');
    await design.spacing('이름 입력칸 → 카운터', nameInput, nameCounter, { vertical: 4 });
    await design.check('이름 카운터', nameCounter, {
      fontSize: 12,
      lineHeight: 16,
      color: 'var(--color-text-alternative)',
    });
    await design.spacing(
      '이름 카운터 → 소개글 라벨',
      nameCounter,
      profileCard.getByText('소개글', { exact: true }),
      {
        vertical: 8,
      },
    );
    await expect(profileCard.getByText('0/30')).toBeVisible();

    // 개인정보 카드 (17012:107973)
    const personalTitle = page.getByRole('heading', { name: '개인정보' });
    const personalCard = personalTitle.locator('xpath=ancestor::section[1]');
    await design.spacing('프로필 카드 → 개인정보 카드', profileCard, personalCard, {
      vertical: 24,
    });
    await design.check('개인정보 카드', personalCard, {
      paddingTop: 24,
      paddingLeft: 24,
      paddingBottom: 24,
      borderRadius: 16,
    });
    const personalTag = personalCard.getByText('모든 동아리에 적용');
    await design.check('개인정보 적용 범위 태그', personalTag, {
      height: 24,
      borderRadius: 5,
      fontSize: 12,
      fontWeight: 600,
      color: 'var(--color-text-normal)',
      backgroundColor: '#6E71731A',
    });
    const personalDescription = personalCard.getByText('가입한 모든 동아리에 똑같이 적용돼요.');
    const phoneLabel = personalCard.getByText('연락처', { exact: true });
    // 제목 블록(24~72) → 필드(96): 24px
    await design.spacing('개인정보 설명 → 연락처 라벨', personalDescription, phoneLabel, {
      vertical: 24,
    });

    const phoneInput = personalCard.getByPlaceholder('010-0000-0000');
    await design.check('연락처 입력칸', phoneInput, {
      width: 640,
      height: 48,
      borderRadius: 12,
      backgroundColor: 'var(--color-container-neutral-alternative)',
    });
    const phonePublic = personalCard.getByText('부원에게 공개', { exact: true }).first();
    await design.spacing('연락처 입력칸 → 공개 체크', phoneInput, phonePublic, { vertical: 8 });
    // 연락처 블록(0~96) → 이메일 블록(124): 28px
    await design.spacing(
      '연락처 공개 체크 → 이메일 라벨',
      phonePublic,
      personalCard.getByText('이메일', { exact: true }),
      {
        vertical: 28,
      },
    );
    const emailPublic = personalCard.getByText('부원에게 공개', { exact: true }).nth(1);
    await design.spacing(
      '이메일 공개 체크 → 학교 라벨',
      emailPublic,
      personalCard.getByText('학교', { exact: true }),
      {
        vertical: 28,
      },
    );
    const schoolInput = personalCard.getByPlaceholder('학교 선택');
    await design.check('학교 드롭다운', schoolInput, {
      width: 640,
      height: 48,
      borderRadius: 12,
      backgroundColor: 'var(--color-container-neutral-alternative)',
    });
    await design.spacing(
      '학교 드롭다운 → 학과 라벨',
      schoolInput,
      personalCard.getByText('학과', { exact: true }),
      {
        vertical: 16,
      },
    );
    await design.spacing(
      '학과 드롭다운 → 학번 라벨',
      personalCard.getByPlaceholder('학과 선택'),
      personalCard.getByText('학번', { exact: true }),
      { vertical: 16 },
    );

    // 버튼 (17015:31860): 카드 아래 40px, 높이 48, 본문 너비
    const submit = page.getByRole('button', { name: '수정 완료' }).locator('visible=true');
    await design.spacing('개인정보 카드 → 수정 완료', personalCard, submit, { vertical: 40 });
    const [cardBox, submitBox] = await Promise.all([
      personalCard.boundingBox(),
      submit.boundingBox(),
    ]);
    expect
      .soft(Math.round(submitBox!.width), '버튼 너비 = 카드 너비')
      .toBe(Math.round(cardBox!.width));
    await design.check('수정 완료 버튼', submit, { height: 48 });

    await design.screenshot('mypage-edit-shared');
  });

  test('이 동아리에만 적용될 때 (17311:220281)', async ({ page, design }) => {
    await stubMyPage(page, clubId, { shared: false });
    await page.goto(`/${clubId}/mypage/edit`);

    const profileCard = page
      .getByRole('heading', { name: `${CLUB_NAME} 프로필` })
      .locator('xpath=ancestor::section[1]');
    await expect(profileCard.getByText(`${CLUB_NAME}에만 적용`)).toBeVisible();
    await design.check(
      '단일 동아리 설명',
      profileCard.getByText('이 동아리 멤버에게 보이는 사진, 배경, 이름, 소개글이에요.'),
      { fontSize: 12, lineHeight: 16, lines: 1 },
    );

    await design.screenshot('mypage-edit-single');
  });
});
