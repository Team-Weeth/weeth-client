# 디자인 토큰

이 문서는 **어떤 토큰을 언제 쓰는지**만 다룬다. 값은 아래 두 곳에 있다.

| 위치 | 역할 |
| --- | --- |
| 피그마 디자인 시스템 | 디자인 원본. 값을 정하는 곳 |
| `src/app/globals.css` | 화면에 실제로 적용되는 값 |

- 크기, 굵기, 색상 코드 같은 값을 이 문서에 옮겨 적지 않는다. 한쪽만 바뀌면 문서가 틀려진다.
- 컴포넌트에는 값을 직접 쓰지 않고 항상 토큰 클래스를 쓴다.

## 값 확인하기

토큰을 고르기 전에 **피그마와 `globals.css`를 함께 확인한다.** 이름이나 옆 컴포넌트를 보고 짐작하지 않는다.

1. **피그마:** 작업할 화면의 최신 시안에서 토큰 이름과 값을 읽는다 (`get_variable_defs`).
   시안이 없으면 같은 토큰을 쓰는 다른 최신 화면에서 읽는다.
2. **코드:** `globals.css`에서 같은 이름의 값을 찾는다.

   ```bash
   grep -nE -- '--sub2-|typo-sub2' src/app/globals.css
   grep -nE -- '--(spacing|margin|padding|radius)-' src/app/globals.css
   ```

   같은 토큰이 여러 번 정의될 수 있다. `:root`가 기본값이고, 어드민 화면은 `[data-admin]`이 타이포를,
   다크 모드는 `.dark`가 색상을 덮어쓴다. 피그마의 `default/*`는 `:root`, `admin/*`는 `[data-admin]`과 비교한다.

### 두 값이 다르면

**피그마가 원본이다.** `globals.css`를 피그마에 맞춘다.

1. 화면에 남은 옛 사본이 아니라 디자인 시스템 라이브러리의 최신 정의가 맞는지 확인한다.
2. 토큰 이름, 피그마 값, 코드 값을 표로 정리해 사용자에게 알린다. 그 토큰을 쓰는 모든 화면이 바뀌기 때문이다.
3. 확인받은 뒤 `globals.css`를 고친다. 컴포넌트에서 `font-*`이나 임의 값으로 차이를 메우지 않는다.

반응형 기준 너비는 예외로 `.claude/rules/responsive.md`를 따른다.

피그마를 볼 수 없으면 `globals.css`만 확인했다고 밝히고, 디자인 시스템과 일치한다고 말하지 않는다.

### 시안 없이 만드는 화면

`/figma-verify`는 비교할 시안이 있어야 쓸 수 있다. 시안이 없으면 토큰을 잘못 골라도 걸러지지 않으므로 다음을 지킨다.

1. 위 순서로 토큰의 값을 확인하고 고른다.
2. 브라우저에서 실제 글자의 `fontSize`, `lineHeight`, `fontWeight`를 잰다 (`getComputedStyle`).
3. 문구, 토큰, 크기/줄 높이, 굵기를 표로 정리해 디자이너가 확인할 수 있게 한다.
   확인받기 전에는 "디자이너 확인 전"이라고 적는다.

## 간격

| 클래스 | 사용하는 단계 |
| --- | --- |
| `gap-N`, `w-N`, `h-N` 등 | `--spacing-N` |
| `p-N`, `px-N`, `py-N` 등 | `--padding-N`, 없으면 `--spacing-N` |
| `m-N`, `mx-N`, `mt-N` 등 | `--margin-N`, 없으면 `--spacing-N` |

**margin은 padding, gap과 단계가 다르다.** `300`, `400`, `500`, `600`에서는 숫자가 같아도 `m-N`이 `p-N`, `gap-N`보다 크다.
값을 확인하지 않고 서로 바꿔 쓰지 않는다.

## 모서리

`rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg`는 `--radius-*`를 쓴다. Tailwind 기본 크기와 다르다.

## 타이포그래피

`@utility`로 정의한 클래스다. 크기, 줄 높이, 굵기, 자간을 한 번에 정하므로 `text-*` 크기, `leading-*`, `font-*`을
덧붙여 조정하지 않는다. 맞지 않으면 다른 토큰을 고른다.

| 클래스 | 용도 |
| --- | --- |
| `typo-h1` | 가장 큰 글자 (예: 출석 코드) |
| `typo-h2` | 페이지 제목, 주요 금액 |
| `typo-h3` | 섹션·모달 제목, 전체 화면 안내 문구 |
| `typo-sub1` | 카드·목록 제목, 기본 다이얼로그 제목 |
| `typo-sub2` | 소제목, 표 머리글, 입력칸 이름, 목록의 이름 |
| `typo-sub3` | `typo-sub2`의 옛 이름. 새 코드에는 쓰지 않는다 (`typo-sub2`로 합칠 예정) |
| `typo-body1` | 본문, 주요 입력칸 |
| `typo-body2` | 보조 본문, 설명, 빈 화면·로딩 문구 |
| `typo-caption1` | 강조하는 작은 글자 (배지, 작은 라벨) |
| `typo-caption2` | 일반 작은 글자 (날짜, 개수, 입력 오류) |
| `typo-button1` | 큰 버튼, 중간 버튼 |
| `typo-button2` | 작은 버튼, 탭, 텍스트 링크 |

`Button`, `DialogHeader`, `TabsTrigger` 같은 공용 컴포넌트에는 타이포가 이미 들어 있으므로 다시 지정하지 않는다.

## 색상

### 글자
| 클래스 | 용도 |
|-------|---------|
| `text-text-strong` | 강조 글자 |
| `text-text-normal` | 기본 글자 |
| `text-text-alternative` | 보조 글자 |
| `text-text-disabled` | 비활성 글자 |
| `text-text-inverse` | 반전 글자 |

### 컨테이너 (배경)
| 클래스 | 용도 |
|-------|---------|
| `bg-container-neutral` | 기본 배경 |
| `bg-container-neutral-interaction` | 기본 배경의 hover·active |
| `bg-container-neutral-alternative` | 보조 배경 |
| `bg-container-primary` | Primary 배경 |
| `bg-container-primary-interaction` | Primary 배경의 hover·active |
| `bg-container-primary-alternative` | 연한 Primary 배경 |
| `bg-container-secondary` | Secondary 배경 |
| `bg-container-secondary-interaction` | Secondary 배경의 hover·active |
| `bg-container-secondary-alternative` | 연한 Secondary 배경 |

### 버튼
| 클래스 | 용도 |
|-------|---------|
| `bg-button-primary` | Primary 버튼 배경 |
| `bg-button-primary-interaction` | Primary 버튼의 hover·active |
| `bg-button-neutral` | 기본 버튼 배경 |
| `bg-button-neutral-interaction` | 기본 버튼의 hover·active |

### 아이콘
| 클래스 | 용도 |
|-------|---------|
| `text-icon-normal` | 기본 아이콘 |
| `text-icon-strong` | 강조 아이콘 |
| `text-icon-alternative` | 보조 아이콘 |
| `text-icon-disabled` | 비활성 아이콘 |
| `text-icon-inverse` | 반전 아이콘 |

### 브랜드
| 클래스 | 색상 |
|-------|-------|
| `text-brand-primary` / `bg-brand-primary` | 청록 (Weeth 대표색) |
| `text-brand-secondary` / `bg-brand-secondary` | 파랑 |
| `text-brand-purple` / `bg-brand-purple` | 보라 |
| `text-brand-pink` / `bg-brand-pink` | 분홍 |
| `text-brand-green` / `bg-brand-green` | 녹색 |
| `text-brand-orange` / `bg-brand-orange` | 주황 |
| `text-brand-brown` / `bg-brand-brown` | 갈색 |

### 상태
| 클래스 | 용도 |
|-------|---------|
| `bg-state-success` / `text-state-success` | 성공 (파랑) |
| `bg-state-caution` / `text-state-caution` | 주의 (노랑) |
| `bg-state-error` / `text-state-error` | 오류 (빨강) |

## z-index 순서

새 오버레이는 임의의 큰 숫자를 쓰지 말고 이 표에 맞춰 배치한다. 예전에는 기준이 없어서 `Toast`가 `z-[9999]`까지 올라갔다.

| 층 | 값 | 예시 |
| --- | --- | --- |
| 페이지 안 오버레이 | `z-10` – `z-50` | `NoticePopup`, 에디터 플로팅 메뉴 |
| Popover 계열 (Radix) | `z-90` | `popover`, `DropdownMenu`, `CalendarPicker`, `alert-dialog`, `TimePicker` |
| `ui/Tooltip` | `z-[100]` | hover 툴팁 |
| 제품 투어 | `z-[110]` | `.claude/rules/tour.md` 참고 |
| Toaster | `z-[9999]` | `Toast` |

## 다크 모드

`html`이나 부모 요소에 `.dark` 클래스를 붙이면 다크 토큰이 적용된다. `dark:` 없이 용도별 토큰만 쓰면 자동으로 전환된다.

## 새 토큰 추가

기존 토큰으로 부족해도 값을 직접 쓰지 않는다. 피그마 디자인 시스템에 있는지 먼저 확인하고, 사용자에게 확인받은 뒤 `globals.css`에 추가한다.
