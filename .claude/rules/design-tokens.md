# Design Tokens

`src/app/globals.css` is the only source for token values in code (Figma decides them, `globals.css` holds them).
This document says **which token to use when**, never how big or what color it is.
Do not copy px, weight or hex values here: a copied value goes stale the next time the CSS changes.

Hardcoding values is forbidden; always use token classes.

## Checking a value

Look it up before choosing a token. Do not infer it from the token name or from a nearby component.

```bash
grep -nE -- '--sub3-|typo-sub3' src/app/globals.css   # typography
grep -nE -- '--(spacing|margin|padding|radius)-' src/app/globals.css
```

A token can be defined more than once: `:root` is the default, `[data-admin]` overrides the
typography scale for admin screens, and `.dark` overrides colors. Read the one that applies to your screen.

## Spacing

| Classes | Scale |
|---------|-------|
| `gap-N`, `w-N`, `h-N`, … | `--spacing-N` |
| `p-N`, `px-N`, `py-N`, … | `--padding-N`, then `--spacing-N` |
| `m-N`, `mx-N`, `mt-N`, … | `--margin-N`, then `--spacing-N` |

**The margin scale is not the padding/gap scale.** At `300`, `400`, `500` and `600`, `m-N` is larger than `p-N` and
`gap-N` with the same number, so do not swap one for the other without checking.

## Border Radius

`rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg` map to `--radius-*`. They are not Tailwind's default sizes.

## Typography

Composite classes defined with `@utility`. Each one sets size, line height, weight and letter spacing together,
so do not add `text-*`, `leading-*` or `font-*` on top to adjust it. Pick another token instead.

| Class | Use for |
|-------|---------|
| `typo-h1` | Largest display text (e.g. attendance code) |
| `typo-h2` | Page titles, key amounts |
| `typo-h3` | Section and dialog titles, full-screen guide messages |
| `typo-sub1` | Card, list and default dialog titles |
| `typo-sub2` | Existing uses only. Do not use in new code; use `typo-sub3` (the two are planned to be merged) |
| `typo-sub3` | Subheadings, table headers, form labels, names in a row |
| `typo-body1` | Main body text, primary input text |
| `typo-body2` | Secondary body text, descriptions, empty and loading states |
| `typo-caption1` | Emphasized small text: badges, small labels |
| `typo-caption2` | Plain small text: dates, counts, field errors |
| `typo-button1` | Large and medium buttons |
| `typo-button2` | Small buttons, tabs, text links |

Shared components already set their own typography (`Button`, `DialogHeader`, `TabsTrigger`). Do not repeat it.

### Screens without a Figma frame

`/figma-verify` needs a frame to compare against, so nothing catches a wrong token on a screen built without one.
When you choose the typography yourself:

1. Check the actual size and weight of each token in `globals.css` before using it.
2. Measure the rendered text in a browser (`getComputedStyle`: `fontSize`, `lineHeight`, `fontWeight`).
3. Report the result as a table (text, token, size / line height, weight) so a designer can confirm it.
   Until then, describe the typography as unconfirmed, not as matching the design system.

## Color Tokens

### Text
| Class | Purpose |
|-------|---------|
| `text-text-strong` | Emphasized text (black) |
| `text-text-normal` | Default text |
| `text-text-alternative` | Secondary text (gray) |
| `text-text-disabled` | Disabled text |
| `text-text-inverse` | Inverted text (white) |

### Container (Background)
| Class | Purpose |
|-------|---------|
| `bg-container-neutral` | Default container background |
| `bg-container-neutral-interaction` | Neutral hover / active state |
| `bg-container-neutral-alternative` | Secondary background |
| `bg-container-primary` | Primary color background |
| `bg-container-primary-interaction` | Primary hover / active state |
| `bg-container-primary-alternative` | Light primary color background |
| `bg-container-secondary` | Secondary color background |
| `bg-container-secondary-interaction` | Secondary hover / active state |
| `bg-container-secondary-alternative` | Light secondary color background |

### Button
| Class | Purpose |
|-------|---------|
| `bg-button-primary` | Primary button background |
| `bg-button-primary-interaction` | Primary button hover / active |
| `bg-button-neutral` | Neutral button background |
| `bg-button-neutral-interaction` | Neutral button hover / active |

### Icon
| Class | Purpose |
|-------|---------|
| `text-icon-normal` | Default icon color |
| `text-icon-strong` | Emphasized icon |
| `text-icon-alternative` | Secondary icon |
| `text-icon-disabled` | Disabled icon |
| `text-icon-inverse` | Inverted icon |

### Brand
| Class | Color |
|-------|-------|
| `text-brand-primary` / `bg-brand-primary` | Green |
| `text-brand-secondary` / `bg-brand-secondary` | Blue |
| `text-brand-purple` / `bg-brand-purple` | Purple |
| `text-brand-pink` / `bg-brand-pink` | Pink |

### State
| Class | Purpose |
|-------|---------|
| `bg-state-success` / `text-state-success` | Success (blue) |
| `bg-state-caution` / `text-state-caution` | Caution (yellow) |
| `bg-state-error` / `text-state-error` | Error (red) |

## z-index Ladder

No central scale existed before this table — that's how `Toast` ended up at `z-[9999]` with nothing documented between it and `z-90`. Place any new overlay by this table instead of picking an arbitrary large number.

| Layer | Value | Example |
| --- | --- | --- |
| Page-level overlays | `z-10` – `z-50` | `NoticePopup`, editor floating menus |
| Popover-family (Radix) | `z-90` | `popover`, `DropdownMenu`, `CalendarPicker`, `alert-dialog`, `TimePicker` |
| `ui/Tooltip` | `z-[100]` | hover tooltips |
| Product tour | `z-[110]` | see `.claude/rules/tour.md` |
| Toaster | `z-[9999]` | `Toast` |

## Dark Mode

Adding the `.dark` class to `html` or a parent element automatically applies dark tokens. Using only semantic tokens (without the `dark:` prefix) provides automatic switching.

## Adding New Tokens

If existing tokens are insufficient, do not hardcode values arbitrarily. Confirm with the user first, then add the token to `globals.css`.
