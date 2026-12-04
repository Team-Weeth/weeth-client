---
name: figma-responsive
description: "기존에 구현된 화면에 피그마 모바일/태블릿 시안을 반응형으로 추가하고, 모든 뷰포트에서 피그마와 수치로 대조한다. '반응형', '모바일 UI', '모바일 시안', '모바일 대응' 요청이나 피그마 모바일 프레임 URL이 주어질 때 사용한다."
argument-hint: '<figma-mobile-url> <route> [figma-desktop-url]'
allowed-tools: Read, Write, Edit, Glob, Grep, Bash, mcp__figma__get_metadata, mcp__figma__get_variable_defs, mcp__figma__get_screenshot, mcp__figma__get_design_context
---

# Figma Responsive

이미 데스크톱으로 구현된 화면에 다른 브레이크포인트 시안을 더한다.
목표는 **새 뷰포트가 피그마와 일치하고, 기존 뷰포트는 하나도 바뀌지 않는 것**이다.
규칙은 `.claude/rules/responsive.md`, 수치 검증은 `/figma-verify`를 따른다.

## 1. 프레임 판정

- 모든 피그마 URL에 `get_metadata`를 호출해 프레임 너비를 읽고 브레이크포인트를 정한다
  (`globals.css`의 `--breakpoint-*` 기준: <696 mobile, 696–1439 tablet, ≥1440 desktop).
- 프레임 너비를 `FIGMA_VIEWPORTS`(e2e/design/design-helpers.ts)와 비교한다. 없는 크기면 추가한다.

## 2. 기준선 고정 — 코드 수정 전에

1. 화면의 기존 디자인 스펙(`e2e/design/<feature>.spec.ts`)이 있는지 찾는다.
2. 데스크톱 시안이 있고 스펙이 없으면, `/figma-verify` 방식으로 **데스크톱 스펙을 먼저 작성해 통과시킨다.**
   통과하지 않으면 반응형 작업과 섞지 말고 사용자에게 보고한다.
3. 데스크톱 시안이 없으면 최소한 `design.screenshot`으로 현재 데스크톱 화면을 남겨 둔다.

## 3. 차이 분석 — 구현 전에 표로 보고

`get_screenshot` + `get_metadata`(+ 필요 시 `get_variable_defs`)로 모바일 시안과 현재 구현을 비교해 정리한다.

| 영역 | 데스크톱(현재) | 모바일(시안) | 방식 |
| --- | --- | --- | --- |
| 목록 | 테이블 | 카드 리스트 | `XxxMobile.tsx`에서 공유 행 컴포넌트 재사용 |
| 필터 | 가로 배치 | 세로 스택 | 태블릿: 데스크톱 컴포넌트에 `tablet:`/`desktop:` 클래스 |

- 팀 컨벤션(`responsive.md`): **모바일 시안 → 별도 파일 `XxxMobile.tsx`**, **태블릿 시안 → 데스크톱 컴포넌트를 클래스로 재배치**.
  표에는 모바일 파일에서 재사용할 훅·하위 컴포넌트와 분기 지점(진입 컴포넌트)을 함께 적는다.
- 숨김/순서 변경/새 진입점처럼 시안만으로 의도가 불명확한 항목은 **구현 전에 사용자에게 묻는다.**
- 새 토큰이 필요하면 제안만 하고 확인받는다.

## 4. 구현

- 모바일: `XxxMobile.tsx`를 새로 만들고, 가장 가까운 공통 진입점에서 `tablet:hidden` / `hidden tablet:*`로 분기한다. 데이터 훅·타입·하위 컴포넌트는 공유한다.
- 태블릿: 데스크톱 컴포넌트 안에서 기존 값을 `desktop:` 뒤로 옮기고, 접두사 없는 클래스를 태블릿 배치로 쓴다.
- 데스크톱 컴포넌트의 기존 렌더 결과는 바꾸지 않는다.

## 5. 검증 루프

한 스펙 파일에 뷰포트별 `test.describe`를 둔다.

```ts
// Figma: 데스크톱 <노드 id, W×H> / 모바일 <노드 id, W×H>
test.describe('<화면> — 데스크톱', () => {
  test.use(FIGMA_VIEWPORTS.desktop);
  // 2단계에서 통과시킨 기존 검사
});

test.describe('<화면> — 모바일', () => {
  test.use(FIGMA_VIEWPORTS.mobile);
  // 모바일 시안 값
});
```

```bash
pnpm test:e2e:design e2e/design/<feature>.spec.ts
```

- ❌는 `/figma-verify` 4단계 분류(구현 버그 / 스펙 오류 / 디자인 결정 필요)로 처리하고 다시 돌린다.
- **데스크톱 ❌가 새로 생기면 회귀다.** 모바일 수치를 맞추려고 데스크톱 기대값을 바꾸지 않는다.
- 추가로 360px(최소 폭)에서 가로 스크롤이 없는지 확인한다:
  `expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)`.
- 수치로 안 잡히는 것(아이콘, 정렬, 잘림)은 스크린샷을 Read로 열어 `get_screenshot`과 비교한다.

## 6. 마무리

- `pnpm typecheck`, `pnpm lint`, 영향받는 Jest 테스트.
- 보고: 뷰포트별 남은 ❌ 표와 분류, 스크린샷 경로, 사용자에게 물어 결정한 의도적 차이.
- 모든 뷰포트가 ✅(또는 확인된 의도적 차이)일 때만 "피그마와 일치"라고 말한다. 스펙은 PR에 포함한다.
