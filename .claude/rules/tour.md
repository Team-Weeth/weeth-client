# Product Tour

A product tour spotlights a single piece of UI for one or two steps so users notice a feature that shipped silently (most often behind a club feature flag). It is not a replacement for `HomeTutorialDialog` (multi-step carousel onboarding) or `DuesOnboardingOverlay` (area-dimming overlay) — those stay as they are. A tour targets one concrete element via a CSS selector.

## Version Pin — react-joyride 3.2.0

**v3 is a full API rewrite.** Every blog post, Stack Overflow answer, and most model training data describe v2. Do not write v2 code.

| v2 (what you remember) | v3.2.0 (actual) |
| --- | --- |
| `import Joyride from 'react-joyride'` | No default export. `import { Joyride, useJoyride } from 'react-joyride'` |
| `callback` prop | `onEvent?: EventHandler` |
| `styles.options.zIndex` | `styles.options` removed → top-level `options?: Partial<Options>` |
| `disableOverlayClose` | `overlayClickAction: 'close' \| 'next' \| 'replay' \| false` |
| `spotlightClicks` | `blockTargetInteraction` — meaning is inverted |
| `disableScrollParentFix` | removed (Floating UI handles it) |
| `floaterProps` | `floatingOptions?: Partial<FloatingOptions>` |
| `disableScrolling` | `skipScroll` |
| `showSkipButton` / `hideBackButton` / `hideCloseButton` | unified into `buttons: ('back'\|'close'\|'primary'\|'skip')[]` |
| `disableBeacon` (step) | `skipBeacon` |
| `styles.buttonNext` | `styles.buttonPrimary` |
| `run` default `true` | `run` default `false` |
| `scrollToFirstStep` default — not an issue in v2 | defaults to `false` in v3. First step can be off-screen if you don't set it `true` |

This project uses `useJoyride()` only — never the `<Joyride>` component. The hook returns `{ Tour, controls, state, step, on, failures }`: `controls.start()` for imperative control, `on(eventType, handler)` for typed events, `failures: StepFailure[]` for selector-rot telemetry.

`targetWaitTimeout` (default `1000ms`) already polls for the target and auto-advances with `EVENTS.TARGET_NOT_FOUND` on timeout — do not build a `MutationObserver` / "target ready" helper, it is redundant.

## Files

| Path | Responsibility |
| --- | --- |
| `src/tours/types.ts` | `TourId`, `TourScope`, `TourTargetId`, `TourDefinition` |
| `src/tours/config.ts` | `TOUR_BASE_OPTIONS`, `TOUR_LOCALE`, `TOUR_Z_INDEX` — the only place numeric literals live |
| `src/tours/target.ts` | `tourTarget()` / `tourSelector()` |
| `src/tours/registry.ts` | `TOUR_REGISTRY` + `selectEligibleTour(tours, input)` (pure function — takes its candidates as an argument, never reaches into `TOUR_REGISTRY` itself) |
| `src/tours/analytics.ts` | the only place PostHog event names exist |
| `src/tours/definitions/{tour-id}.tsx` | one file per **shipped** tour: target map + `TourDefinition`, registered in `TOUR_REGISTRY` |
| `src/tours/examples/` | reference-only tours (e.g. `admin-warning.example.tsx`) — demonstrate the pattern end-to-end, never registered in `TOUR_REGISTRY`, never wired into a real component |
| `src/components/tour/TourMount.tsx` | `'use client'` — cheap gate + `next/dynamic` boundary |
| `src/components/tour/TourRunner.tsx` | `'use client'` — `useJoyride`. The only place that imports react-joyride at runtime |
| `src/components/tour/TourTooltip.tsx` | `'use client'` — cva + design tokens |
| `src/components/tour/TourArrow.tsx` | `arrowComponent` — 밑변을 툴팁 테두리 위로 겹치고 빗변에 같은 테두리를 그려 박스와 이어지게 함 (기본 화살표는 테두리가 없어 끊겨 보임) |
| `src/hooks/tour/useEligibleTour.ts` | resolves `selectEligibleTour()` against store + route + role + flags |
| `src/hooks/tour/useTourContext.ts` | 투어 대상을 가진 모달이 열려 있는 동안 투어 컨텍스트를 등록 (`useTourContext(id, open)`) |
| `src/tours/dom.ts` | 투어 레이어 DOM 판별 (`isInsideTourLayer`, `isTourTooltipOpen`) — `ui/dialog`가 투어 조작으로 모달이 닫히지 않게 할 때 사용. react-joyride 런타임 import 없음 |
| `src/components/tour/TourModalHold.tsx` | 모달 콘텐츠 안에서 마운트된 동안 페이지 투어 보류 — `ui/dialog`·`alert-dialog`·`Sheet`·`BottomSheet`에 내장 |
| `src/stores/useTourStore.ts` | seen state (persisted) + active-tour lock, suppressors, contexts, open modals, paused progress (memory) |
| `src/lib/analytics.ts` | PostHog wrapper (first custom event producer in this repo) |

## Hard Rules

1. `src/tours/**` may only `import type` from `react-joyride`. Runtime import happens in `TourRunner.tsx` only — otherwise the `next/dynamic` boundary is defeated and ~85KB loads on every route.
2. Never call `useClubFeatures()` inside a tour definition or the runner. `TourRunner` mounts above the per-page `ClubFeatureProvider`, so the hook would read `DEFAULT_CLUB_FEATURES` (all `false`) and every flagged tour would silently never run. Features are resolved server-side in the layout and passed down as a prop.
3. Never pass `portalElement`. It changes how the overlay sizes itself and fails silently (no error, nothing renders) if the selector doesn't match.
4. Every step in one tour definition must live on the route declared by `definition.match`. Multi-route tours are not supported yet (need a `before` step hook + `router.push`).
5. Never target an element inside a Radix `Sheet` / `Popover`, or inside a `Dialog` without a tour context. Radix sets `pointer-events: none` on `<body>` while open, closes on outside click/ESC, and traps focus — so the tooltip is unclickable and any tour interaction closes the modal. Use a suppressor instead (see Gating Matrix). The one supported exception is a `DialogContent` (`@/components/ui/dialog`) target through a **tour context** — see "Tours Inside a Dialog".
6. No raw colors — see Token Bridge. Numeric literals live only in `src/tours/config.ts`.
7. Only one tour runs at a time (the `activeTourId` lock in `useTourStore`). Bump `definition.version` whenever a tour's copy or steps change so users who already saw it see it again.
8. The lock's acquire and release live in the **same `useEffect`, in `useEligibleTour`**, keyed on the eligibility input (`candidate`) — never on `activeTourId` itself. `activeTourId` is what `requestStart` changes; listing it as a dependency makes the effect re-run the instant it succeeds, discarding the just-registered cleanup before it can ever fire on a real unmount. `TourRunner` does not call `finish()` on unmount — only on a genuine `TOUR_END`. Don't split acquire/release across two different components' lifecycles again; that asymmetry is what breaks under React Strict Mode's mount→cleanup→remount replay (see `useEligibleTour.test.ts`'s Strict Mode case).
9. `overlayClickAction: 'close'` / `dismissKeyAction: 'close'` do **not** exit the tour — v3's `close()` action only advances one step (`index + 1`), same as clicking the skip-less primary button. On a multi-step tour, repeated overlay-clicks/ESC march through to the end and finish as `STATUS.FINISHED`, not `SKIPPED`. There is no `'skip'` value for these two options (only `closeButtonAction` has one). `TourRunner` corrects for this in its own analytics — a `TOUR_END` whose `action` is `ACTIONS.CLOSE` is recorded as `tour_skipped` even when `status === STATUS.FINISHED` — but the actual UX (ESC doesn't dismiss in one press on anything but a 1-step tour) is an accepted v3 limitation, not something to "fix" via these options.

## Target Convention

```ts
// src/tours/types.ts
/**
 * `<tour-id>.<step-id>` — the attribute value and the selector both derive from this one literal.
 * Generic over `string`, not `TourId` — a tour's own shape doesn't depend on whether it is
 * registered in TOUR_REGISTRY yet (see src/tours/examples/).
 */
type TourTargetId<T extends string = string> = `${T}.${string}`;
```

```ts
// src/tours/target.ts
const TOUR_TARGET_ATTRIBUTE = 'data-tour';

/** Spread onto the target: <div {...tourTarget(T.typeToggle)} /> */
function tourTarget(id: TourTargetId) {
  return { [TOUR_TARGET_ATTRIBUTE]: id } as { 'data-tour': TourTargetId };
}

/** Use in step.target: '[data-tour="admin-warning.type-toggle"]' */
function tourSelector(id: TourTargetId) {
  return `[${TOUR_TARGET_ATTRIBUTE}="${id}"]`;
}
```

Every tour definition exports a frozen target map; both the target component and the step reference the same literal through that map — this is what actually prevents drift, not the helper functions alone:

```ts
// src/tours/definitions/admin-warning.tsx — example
const ADMIN_WARNING_TARGETS = {
  typeToggle: 'admin-warning.type-toggle',
} as const satisfies Record<string, TourTargetId<'admin-warning'>>;
```

`registry.test.ts` asserts every `step.target` equals `tourSelector()` of a value from that tour's target map, prefixed with `${id}.`.

## Token Bridge

Verified `Options` keys (from v3.2.0 `src/types/common.ts`): `overlayColor backgroundColor arrowColor textColor primaryColor width zIndex spotlightPadding spotlightRadius offset arrowSize arrowBase scrollOffset skipBeacon showProgress buttons blockTargetInteraction overlayClickAction dismissKeyAction targetWaitTimeout closeButtonAction disableFocusTrap skipScroll hideOverlay` and `before`/`after` hooks.

"No hardcoded values" resolves in three layers:

1. **Color → `var()` string.** `options.overlayColor` flows into `styles.overlay.backgroundColor`, consumed as the overlay SVG `<path>`'s `fill`. `fill="var(--color-overlay-dim)"` resolves because the token is already declared on `:root` and `.dark` in `globals.css` — dark mode works for free. Reuse existing tokens: `--color-overlay-dim`, `--color-container-floating`, `--color-text-on-floating`, `--color-floating-border`.
2. **Numbers → named constants in `src/tours/config.ts`.** `zIndex` / `spotlightRadius` / padding are typed `number`, so `var()` is not possible. Keep them in one file with a comment explaining why they're literals.
3. **Everything else → our `tooltipComponent`.** Use Tailwind token classes only. Never touch `styles.tooltip*` / `styles.button*`. The only `styles` key this project sets is the spotlight ring (`styles.spotlight`, typed `SVGAttributes<SVGPathElement>` in v3).

Reuse `--tour-tooltip-width`, already declared in `globals.css` — do not add another width token per tour:

```css
--tour-tooltip-width: min(320px, calc(100vw - 32px)); /* v3 default of 380px is wider than our 360px mobile base */
```

```ts
// src/tours/config.ts
const TOUR_Z_INDEX = 110; // above ui/Tooltip's z-[100], below the global z-[9999] toaster

const TOUR_BASE_OPTIONS = {
  overlayColor: 'var(--color-overlay-dim)',
  backgroundColor: 'var(--color-container-floating)',
  arrowColor: 'var(--color-container-floating)',
  textColor: 'var(--color-text-on-floating)',
  primaryColor: 'var(--color-button-primary)',
  width: 'var(--tour-tooltip-width)',
  zIndex: TOUR_Z_INDEX,
  spotlightPadding: 8,
  spotlightRadius: 12, // = --radius-md
  offset: 12,
  arrowSize: 10,
  arrowBase: 20,
  scrollOffset: 96, // clears the sticky Header
  skipBeacon: true,
  showProgress: false, // the step counter is rendered by TourTooltip itself
  buttons: ['skip', 'primary'],
  blockTargetInteraction: false,
  overlayClickAction: 'close',
  dismissKeyAction: 'close',
  targetWaitTimeout: 3000,
  closeButtonAction: 'skip',
} satisfies Partial<Options>;
```

`TourTooltip` reuses `Button` and wraps its content in `AdminScopeBoundary` — the tooltip is portaled to `document.body`, outside `[data-admin]`, so without the boundary it loses the admin typography scale. Spread `tooltipProps` / `primaryProps` / `skipProps` onto the DOM — they already carry `role`, `aria-modal`, `aria-label`, and `onClick`; never rebuild them by hand.

### Standardised vs Overridable Props

| Fixed — do not change per tour | Overridable per tour/step |
| --- | --- |
| `continuous`, `scrollToFirstStep`, `tooltipComponent`, `arrowComponent`, `locale`, every color, `width`, `zIndex`, `skipBeacon`, `showProgress`, `buttons`, `overlayClickAction`, `dismissKeyAction`, `targetWaitTimeout`, `closeButtonAction`, `styles.spotlight`, `floatingOptions` | `step.target`, `step.id`, `step.title`, `step.content`, `step.placement`, `step.spotlightPadding`, `step.isFixed`, `step.blockTargetInteraction`, `definition.startDelayMs` |

## Gating Matrix

`selectEligibleTour()` is a pure, synchronous function — no `MutationObserver`, no async polling (v3's `targetWaitTimeout` already covers the DOM side).

| Gate | Source | On failure |
| --- | --- | --- |
| Store rehydrated | `useTourStore().hasHydrated` | Render nothing |
| Scope matches | `definition.scope` vs the mount's `scope` prop | Tour skipped |
| Route matches | `definition.match(pathname)` | Tour skipped |
| Role allowed | `useUserRole()` | Tour skipped |
| Feature flag on | `features[requiresFeature]` (prop from the RSC layout) | Tour skipped |
| Viewport | `definition.viewport`: `'tablet'` (≥696px) / `'mobile'` (<696px), via `useIsTablet()`; omitted = every width. Use separate tours per width when the target elements differ | Tour skipped |
| Context matches | `definition.context` ? `contexts.includes(context)` : `contexts.length === 0` | Tour skipped |
| No open modal (page tours only) | `!definition.context` → `openModals.length === 0` | Tour skipped — held, resumes when the modal closes |
| Not expired | `today <= expiresAt` (KST, inclusive; omitted = never expires) | Tour skipped |
| Not seen at this version | `completed[key] < version` | Tour skipped |
| No suppressors | `suppressors.length === 0` | Render nothing |
| Lock acquired | `requestStart(tour.id) === true` | Render nothing |

Only one tour is active at a time — a single `activeTourId` slot in `useTourStore`. Modals built on `components/ui` hold page tours automatically (see "Modal hold" below). Suppressors are still needed for overlays that are not one of those modals, or that must block every tour including context tours: `HomeTutorialDialog` and `NoticePopup` both register one; a new overlay of that kind needs the same four lines (`suppress()` on open, `release()` on close/unmount) wired into its own component.

### Modal hold

Every modal in `components/ui` — `DialogContent`, `AlertDialogContent`, `SheetContent`, `BottomSheetContent` — renders `<TourModalHold />` inside its Radix/vaul `Content`, so page tours (no `context`) are held while any of them is open; a context tour still runs inside its own modal. The hold lives inside `Content` on purpose: the wrapper components render even while closed, `Content` only mounts when open. A new modal primitive outside these four must render `<TourModalHold />` the same way.

A page tour interrupted by a modal (or by any other gate dropping mid-run, e.g. the viewport crossing the `viewport` boundary) is not marked seen. `TourRunner` saves `{ index, startedAt, viewedStepIds }` to the memory-only `progress` map — keyed like `completed` (`getTourSeenKey`), so progress never leaks across clubs — on the first `EVENTS.TOUR_START` and on every `EVENTS.TOOLTIP`; when the tour becomes eligible again it calls `controls.start(savedIndex)`, skips `tour_started`, and does not re-count already viewed steps. `TOUR_END` clears the entry. Progress does not survive a reload.

## Tours Inside a Dialog

A tour whose target lives inside a modal sets `definition.context` (`TourContextId` in `src/tours/types.ts`). The modal registers the context while the relevant view is open:

```tsx
useTourContext('session-create', open && activeTab === 'SESSION');
```

- A tour with a `context` runs only while that context is open; while any context or modal is open, tours without one are held (see "Modal hold"), so a page tour never runs over the modal.
- `TourRunner` gives context tours `pointer-events: auto` on the overlay/floater (overriding the `<body>` `pointer-events: none`) and wraps the tooltip in `DialogTourTooltip` — a nested Radix `FocusScope` that pauses the dialog's focus trap so Tab reaches the tooltip buttons.
- `DialogContent` in `@/components/ui/dialog` ignores outside pointer-down/interact on the tour layer and ESC while a tooltip is open (`src/tours/dom.ts`), so tour interaction never closes the modal. Other dialog implementations (`alert-dialog`, `Sheet`) have no such guard — don't target them.
- Context tours usually need `step.isFixed: true` (the modal is `position: fixed`).
- The same context can be registered by a full-page editor that replaces the list on mobile (`MobileScheduleCreatePage`). Such a page also renders `<TourModalHold />` (built into `MobileEditPageFrame`, so edit pages get it too; `AdminScheduleMobileScreen` renders it for its detail, month picker and search views): it hides the page tour's targets, so page tours must wait even when the page has no context of its own. Attach the `tourTarget` in the form shared by both so it is mounted in only one place at a time.
- When the modal closes mid-tour, the context is released, eligibility drops to `null`, and the lock is released by `useEligibleTour` (Hard Rule 8).

## z-index Ladder

| Layer | Value | Example |
| --- | --- | --- |
| Page-level overlays | `z-10` – `z-50` | `NoticePopup`, editor floating menus |
| Popover-family (Radix) | `z-90` | `popover`, `DropdownMenu`, `CalendarPicker`, `alert-dialog`, `TimePicker` |
| `ui/Tooltip` | `z-[100]` | hover tooltips |
| **Product tour** | `z-[110]` (`TOUR_Z_INDEX`) | tour overlay + spotlight |
| Toaster | `z-[9999]` | `Toast` |

This ladder was previously undocumented, which is how `Toast` ended up at `z-[9999]` with nothing between it and `z-90`. Place any new global overlay by this table, not by guessing a large number.

## Analytics

`src/lib/analytics.ts` wraps PostHog (the first custom event producer in this repo — `posthog.init()` already runs in `instrumentation-client.ts`, nothing calls `capture()` yet):

```ts
function trackEvent(name: string, properties?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  if (!posthog.__loaded) return; // no key / non-prod — no-op, never throws
  posthog.capture(name, properties);
}
```

| Event | v3 signal | Properties |
| --- | --- | --- |
| `tour_started` | `EVENTS.TOUR_START` | `tour_id tour_version club_id scope step_count` |
| `tour_step_viewed` | `EVENTS.TOOLTIP` | `+ step_id step_index` |
| `tour_completed` | `EVENTS.TOUR_END && status === STATUS.FINISHED` | `+ duration_ms` |
| `tour_skipped` | `EVENTS.TOUR_END && status !== FINISHED` | `+ step_id step_index origin` |
| `tour_step_failed` | `EVENTS.TARGET_NOT_FOUND` | `+ step_id reason` |

`tour_step_failed` is not optional: v3 silently advances past a missing target, so this is the only signal that a `data-tour` attribute was removed by an unrelated refactor. `origin` comes from v3's `ORIGIN` enum (`button_skip` / `button_close` / `overlay` / `keyboard`) — it distinguishes "not interested" from "closed by accident". `tour_step_viewed` fires on `EVENTS.TOOLTIP`, not `STEP_BEFORE`, so a step that auto-advanced on timeout is not counted as "viewed". Event names live only in `src/tours/analytics.ts`.

If **every** step in a run fails with `TARGET_NOT_FOUND` (nothing was ever shown), the tour is not marked seen — it stays eligible so the next page load (after the selector regresses or a slow render finishes) gets a real chance to show it. A run where at least one step was viewed is marked seen regardless of how it ends. Likewise, a multi-step tour that the user exits via overlay-click/ESC (`close` only advances one step at a time — see "Hard Rules") is recorded as `tour_skipped`, never `tour_completed`, even if `close` happened to land past the last step.

## Accessibility & Mobile

v3 already provides these — do not reimplement: focus trap (`disableFocusTrap: false` by default, traps Tab/Shift-Tab inside the tooltip, restores previous focus with `preventScroll: true` on unmount), `ESC` (`dismissKeyAction`), ARIA (`role` + `aria-modal` on `tooltipProps`, `aria-label` on the button prop bundles).

| Case | Handling |
| --- | --- |
| `prefers-reduced-motion` | `useSyncExternalStore` + `matchMedia` → `scrollDuration: 0`, `floatingOptions.autoUpdate.animationFrame: false`, a `@media` rule on the tooltip's enter animation. Not handled anywhere else in this repo today — this is new. |
| Target unmounts/hidden | v3 polls for `targetWaitTimeout: 3000`, then `TARGET_NOT_FOUND` + auto-advance. Rule: every step in a tour stays on the one route `match` declares. |
| Scroll containers | `admin/layout.tsx` scrolls via `<main className="overflow-y-auto">`; `(main)` scrolls the document. v3 resolves the scrollparent on its own — don't pass `portalElement`. `scrollOffset: 96` clears the sticky `Header`. |
| `portalElement` | Never set it (see Hard Rules). |
| Radix Dialog/Sheet/Popover as a target | Not supported, except a `ui/dialog` target through a tour context (see "Tours Inside a Dialog") — otherwise use a suppressor and wait for the modal to close. |
| Mobile (majority of users) | `width: var(--tour-tooltip-width)`; prefer `placement: 'bottom'` / `'auto'`; `shiftOptions.padding: 12`; `scrollToFirstStep: true` is mandatory. Keep steps ≤ 3, copy ≤ 2 lines. |
| `HomeTutorialButton` FAB | Fixed bottom-right on Home. Home-route tour steps should avoid bottom-right placement. |
| Capacitor shell | `@capacitor/*` is a dependency. If a bottom-placed step clips on a notched device, apply `env(safe-area-inset-bottom)` — verify on a real device during the pilot. |

## Adding a Tour

1. Identify the target route/component, pick `scope` (`admin/**` → `admin`, everything else → `main`).
2. Draft 2–3 steps: target, title, content, placement — confirm copy with a human, it's user-facing text.
3. Create `src/tours/definitions/{tour-id}.tsx`: target map + `TourDefinition`. `priority` = current max + 10. `version: 1`.
4. Spread `tourTarget(...)` onto each target element.
5. Register the tour in `TOUR_REGISTRY` and the `TourId` union.
6. If gated by a feature, set `requiresFeature` — reuse that feature's flag, never create a tour-only flag.
7. For a "new feature" announcement, set `expiresAt: 'YYYY-MM-DD'` (default: 6 weeks after release; re-check it when the release date moves). Omit it for evergreen how-to tours. Expired tours stop showing but their code stays — remove it separately. Pin the clock in the tour's e2e spec so it does not fail after expiry.
8. Confirm `TourMount` is present in the layout for this `scope`.
9. Add registry + e2e test cases. Run `pnpm test src/tours src/components/tour` and `pnpm typecheck`.

(The `/feature-tour` skill automates and expands this checklist.)

## Testing

| Target | File | Approach |
| --- | --- | --- |
| Registry invariants | `src/tours/__tests__/registry.test.ts` | Unique `id`/`priority`; `version >= 1`; every `step.target` matches that tour's target map via `tourSelector()`; `jest.mock('react-joyride', () => { throw ... })` then `require('@/tours/registry')` to catch any accidental runtime import |
| Selector helper | `src/tours/__tests__/target.test.ts` | Round-trip: render `<div {...tourTarget(id)} />`, assert `querySelector(tourSelector(id))` finds it |
| Seen state / lock | `src/stores/__tests__/useTourStore.test.ts` | Key shape; `markSeen` bumps version → re-eligible; second `requestStart` returns `false`; `suppress`/`release` idempotent; `partialize` excludes memory-only fields |
| Eligibility | `src/tours/__tests__/select-eligible-tour.test.ts` | Gating Matrix as `it.each` — pure function, no DOM, no mocks. Highest-ROI test in this whole area |
| Lock acquire/release symmetry | `src/hooks/tour/__tests__/useEligibleTour.test.ts` | Suppression mid-run releases the lock; unmount releases the lock; a `{ wrapper: StrictMode }` case asserts the lock survives mount→cleanup→remount exactly once — this is the regression test for Hard Rule 8 |
| Tooltip | `src/components/tour/__tests__/TourTooltip.test.tsx` | RTL smoke test, step counter, `getByRole('button', { name: '다음' })`, last step hides skip. Assert behavior, never `cva` class names |
| Runner orchestration | `src/components/tour/__tests__/TourRunner.test.tsx` | `jsdom` has no layout engine — `getBoundingClientRect` returns zeros, so the real `Joyride` can't position anything. Replace `useJoyride` with a fake exposing an event registry + a `controls.start` spy; drive `TOUR_START → TOOLTIP → TOUR_END(FINISHED)` |
| Analytics wrapper | `src/lib/__tests__/analytics.test.ts` | No-op when `posthog.__loaded` is falsy |
| Full flow | `e2e/specs/tour.spec.ts` | `getByRole` first; assert tooltip → next → second step → skip → reload shows no tour; separate `ESC` case; no visual snapshot (see `e2e-snapshot-os-mismatch`) |

## Known Pitfalls

See [[react-joyride-nextjs-투어]] in `docs/트러블슈팅/` for the full writeup. Short version: this is react-joyride **v3**, not the v2 everyone remembers (see Version Pin above); the tooltip is portaled outside `[data-admin]`; and Radix's `pointer-events: none` on `<body>` kills the spotlight underneath an open dialog.
