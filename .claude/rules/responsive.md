# Responsive

Breakpoints are defined only in `src/app/globals.css` (`--breakpoint-*`). If this table and the CSS differ, the CSS wins — fix this table.

| Prefix | Applies from | Figma frame |
| --- | --- | --- |
| (none) | 0px | mobile (375px wide) |
| `tablet:` | 696px | tablet |
| `desktop:` | 1440px | desktop (1440px wide) |

## Team convention: mobile is separate, tablet rearranges desktop

| Viewport | How it is built |
| --- | --- |
| Mobile (<696px) | Its own UI. Put it in a **separate file** (`MobileXxx.tsx`) in the same feature folder, even when parts look similar. The `Mobile` prefix keeps mobile files grouped together in the folder listing. |
| Tablet (696–1439px) | The **desktop component, rearranged** with `tablet:` / `desktop:` classes (wrap, stack, column count, widths). No separate tablet file. |
| Desktop (≥1440px) | The existing desktop component. |

- Share data hooks, types and leaf UI (badges, rows, items) between `Xxx.tsx` and `MobileXxx.tsx`; only the layout shell is duplicated.
- Switch at the nearest shared entry point (page content or section), not deep inside each leaf:

  ```tsx
  <>
    <MobileXxx className="tablet:hidden" />
    <Xxx className="hidden tablet:flex" />
  </>
  ```

  CSS switching keeps SSR markup identical on every device. Use `useMediaQuery` only when both trees cannot render together (heavy or stateful content, duplicated dialogs/IDs), and note the hydration flash.
- Small mobile-only tweaks on a screen that has no mobile frame of its own may stay as classes; once a mobile Figma frame exists, follow the separate-file rule.

## Rules

- Inside the desktop component, unprefixed classes are the tablet layout and `desktop:` overrides upward. When adding tablet support to an existing desktop component, move the current values behind `desktop:` instead of rewriting them. Do not use `max-*:` variants unless overriding upward is impossible.
- The desktop render must not change when mobile/tablet work is added — verify every viewport (see `/figma-responsive`).
- Admin screens: `[data-admin]` shrinks the typography scale one step. Check the mobile Figma font sizes against the admin scale before choosing `typo-*`; if mobile needs the non-admin scale, ask instead of hardcoding sizes.
- Touch targets on mobile are at least 44px unless Figma explicitly says otherwise.
- No horizontal page scroll at 360px. Wide content (tables, calendars) scrolls inside its own container.
- Hover-only affordances need a visible or tap alternative on mobile.
