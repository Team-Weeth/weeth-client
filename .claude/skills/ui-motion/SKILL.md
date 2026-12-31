---
name: ui-motion
description: "화면의 인터랙션(펼치기·접기, 탭 전환, 헤더 교체, 목록 추가·삭제, 모달·시트 열기)에 어울리는 애니메이션을 추천하고, 확인받은 뒤 저장소 관례대로 추가한다. '애니메이션', '모션', '트랜지션', '자연스럽게', '부드럽게', '전환 효과' 요청에 사용한다."
argument-hint: '<컴포넌트 경로 또는 화면> [대상 인터랙션]'
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

# UI Motion

목적은 **상태 변화를 이해하기 쉽게** 만드는 것이다. 장식용 애니메이션은 추가하지 않는다.
추천 → 사용자 확인 → 구현 → 검증 순서로 진행하고, 추천 없이 바로 넣지 않는다.

## 1. 인터랙션 목록 만들기

대상 컴포넌트를 읽고 상태가 바뀌는 지점을 모두 찾는다.

- 조건부 렌더링(`cond && <X />`, 삼항), `expanded`·`open`·`activeTab` 같은 상태, `key` 교체
- Radix(`Dialog`, `Popover`, `DropdownMenu`, `Tabs`)와 vaul 시트 — 이미 애니메이션이 있는지 확인한다
- 같은 화면의 데스크톱·모바일 버전이 있으면 둘 다 본다. 같은 인터랙션은 같은 모션을 쓴다

## 2. 추천 표 — 구현 전에 보고하고 확인받는다

| 인터랙션 | 현재 | 추천 패턴 | 시간·이징 | 이유 |
| --- | --- | --- | --- | --- |
| 회차 펼치기·접기 | 즉시 나타남 | 높이 펼침 + 페이드 (P1) | 200ms ease-in-out | 내용이 어디서 나왔는지 보여준다 |

- 한 화면에 패턴을 섞지 않는다. 같은 종류의 변화는 같은 패턴·시간을 쓴다.
- 애니메이션이 오히려 방해되는 곳(자주 반복하는 조작, 입력 중 피드백)은 "추가하지 않음"으로 적는다.

## 3. 패턴 카탈로그 (이 저장소 관례)

기본은 **CSS(Tailwind) + `tw-animate-css`**다. `framer-motion`은 랜딩 페이지에서만 쓰고 있다.
앱 화면에서는 CSS로 표현할 수 없을 때(퇴장 애니메이션이 필요한 목록 항목, 레이아웃 이동)만 쓰고, 쓰기 전에 사용자에게 묻는다.

### P1. 펼치기·접기 (아코디언, 회차 목록, 하위 메뉴)

`height: auto` 대신 grid 행 높이를 0fr↔1fr로 바꾼다. 참고 구현: `src/components/admin/layout/MemberNavGroup.tsx`.

```tsx
<div
  className={cn(
    'grid transition-[grid-template-rows,opacity] duration-200 ease-in-out motion-reduce:transition-none',
    expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
  )}
  {...(!expanded && { inert: true })}
>
  <div className="min-h-0 overflow-hidden">{children}</div>
</div>
```

- 닫힌 내용도 DOM에 남기고 `inert`로 포커스·스크린리더에서 뺀다. `cond && <X />`로 지우면 닫힘 애니메이션이 없다.
- 토글 아이콘은 `transition-transform duration-200` + `rotate-180`.
- 안쪽 래퍼에 padding을 주면 0fr에서도 padding만큼 남는다. padding은 더 안쪽 요소에 준다.

### P2. 세그먼트·탭 전환

- **선택 표시**: 활성 칩 배경을 하나의 인디케이터로 두고 `transform: translateX()`로 옮긴다(`transition-transform duration-200 ease-out`).
  `left`·`width` 전환은 레이아웃을 다시 계산하므로 칸 너비가 같으면 transform을 쓴다. 칸 너비가 다르면 기존 방식(`transition-[left,width]`)을 유지한다.
- **내용 교체**: 바뀌는 영역에 `key={activeTab}`을 주고 `animate-in fade-in duration-200`으로 들어오게 한다. 나가는 쪽 애니메이션은 넣지 않는다(두 내용이 겹쳐 보인다).
  첫 렌더에는 걸지 않는다. 사용자가 탭을 바꾼 뒤에만 클래스를 붙인다:

  ```tsx
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);
  const changeTab = (next: Tab) => {
    if (next === activeTab) return;
    setHasSwitchedTab(true);
    setActiveTab(next);
  };

  <div
    key={activeTab}
    className={cn(hasSwitchedTab && 'animate-in fade-in duration-200 motion-reduce:animate-none')}
  />
  ```

  `key`를 바꾸면 그 영역이 다시 마운트되어 **안쪽 로컬 상태(입력값, 펼침 상태 등)가 초기화된다.** 탭을 오가도 유지해야 하는 상태가 있으면 상위로 올리거나, `key` 대신 두 패널을 모두 마운트해 두고 `hidden`으로 전환한다.
- 탭 사이 방향이 의미 있을 때만(단계형 흐름) `slide-in-from-right-4` / `slide-in-from-left-4`를 쓴다. 단순 필터 탭은 페이드만.

### P3. 같은 자리 교체 (헤더 ↔ 검색 바, 버튼 라벨)

`key`로 교체하고 들어오는 쪽만 `animate-in fade-in duration-150`. 높이가 같은 컨테이너 안에서 바꿔 아래 내용이 흔들리지 않게 한다.
P2와 같이 첫 렌더에는 걸지 않고, 사용자 조작으로 바뀐 뒤에만 클래스를 붙인다.

### P4. 오버레이 (Dialog, Popover, Dropdown, Sheet)

공용 컴포넌트(`src/components/ui/*`)가 이미 `data-[state=open]:animate-in` / `data-[state=closed]:animate-out`을 갖고 있다. **새로 만들지 않는다.** 직접 만든 오버레이만 같은 클래스를 맞춘다.

### P5. 목록 항목 추가·삭제

추가는 `animate-in fade-in slide-in-from-top-1 duration-200`. 삭제 퇴장 애니메이션은 CSS로 어렵다. 필요하면 framer-motion `AnimatePresence`를 제안하고 확인받는다.

## 4. 시간·이징 기준

| 용도 | 시간 | 이징 |
| --- | --- | --- |
| 색·작은 상태(hover, 선택 색) | 150ms | 기본(ease) |
| 펼침·접힘, 탭 전환, 인디케이터 이동 | 200ms | ease-in-out (토글) / ease-out (등장) |
| 큰 영역 등장(시트, 화면 전환) | 300ms | ease-out |

- 300ms를 넘기지 않는다. 사용자가 기다리게 된다.
- 새 duration·easing 토큰이 필요하면 `globals.css`에 바로 넣지 말고 먼저 제안한다(`.claude/rules/design-tokens.md`).

## 5. 지켜야 할 것

- **움직임 줄이기 설정 존중**: 모든 transition·animation에 `motion-reduce:transition-none` / `motion-reduce:animate-none`을 붙인다. JS로 제어하면 `TourRunner.tsx`의 `usePrefersReducedMotion`을 참고한다.
- **transform·opacity 우선**: `top`, `left`, `margin`, `height` 직접 전환은 피한다(P1의 grid 방식은 예외).
- **첫 렌더에는 애니메이션 없음**: 서버 렌더된 화면이 로드될 때 움직이지 않게 한다. 등장 애니메이션은 사용자 조작으로 바뀐 경우(`key` 교체 등)에만 걸린다.
- **조작을 막지 않는다**: 애니메이션 중에도 클릭·스크롤이 가능해야 한다. 끝날 때까지 기다리는 로직을 만들지 않는다.
- **접근성 상태 유지**: `aria-expanded`, `aria-selected`, `inert`는 애니메이션과 무관하게 즉시 바뀐다.
- `transition-all`은 쓰지 않는다. 바뀌는 속성만 적는다.

## 6. 검증

1. `pnpm typecheck`, `pnpm lint`, 영향받는 Jest 테스트. jsdom은 transition을 실행하지 않으므로 **최종 상태**(보임·숨김, `aria-expanded`, `inert`)를 검사한다.
   P1처럼 닫힌 내용이 DOM에 남게 바꾸면 `queryByText(...)).not.toBeInTheDocument()` 검사가 깨진다. `not.toBeVisible()` 대신 `inert` 조상이나 `aria-expanded`로 바꾼다.
2. 화면에 디자인 스펙(`e2e/design/*.spec.ts`)이 있으면 다시 돌린다. `design` 프로젝트는 `playwright.config.ts`에서 `reducedMotion: 'reduce'`로 돌고 헬퍼가 박스가 멈출 때까지 기다리므로, 최종 레이아웃이 Figma와 같은지 확인된다.
3. 실제 움직임은 dev 서버에서 직접 확인한다. 브라우저/OS의 "동작 줄이기"를 켜면 애니메이션이 사라지는지도 본다.

## 7. 보고

- 적용한 인터랙션·패턴·시간 표, 추가하지 않은 곳과 이유
- 깨졌다가 고친 테스트, 직접 확인하지 못한 항목(실기기 등)
