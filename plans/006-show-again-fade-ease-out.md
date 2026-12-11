# 006 — Showing the overlay again fades in on the ease-out

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: LOW
- **Category**: Easing & duration
- **Estimated scope**: 1 file, 2 lines

## Problem

When the hidden overlay is shown again by a click (not ⌥H, which is instant), each layer fades in over 100ms with the Web Animations easing `'ease'`. It is an entrance, so it should use the strong ease-out.

```tsx
// src/overlay/Overlay.tsx:707 — current
    fades.current = layers.map((el, i) => el.animate([{ opacity: wasHidden ? 0 : from[i] }, { opacity: 1 }], { duration: 100 * SLOW, easing: 'ease' }))
```

```tsx
// src/overlay/Overlay.tsx:7 — current import
import { FRAME, FRAME_THEME, GLOBAL_CSS, SKILL_HUE, SLOW, themeCSS, canExpand, reduced } from './tokens'
```

## Target

```tsx
import { EASE_OUT, FRAME, FRAME_THEME, GLOBAL_CSS, SKILL_HUE, SLOW, themeCSS, canExpand, reduced } from './tokens'
...
    fades.current = layers.map((el, i) => el.animate([{ opacity: wasHidden ? 0 : from[i] }, { opacity: 1 }], { duration: 100 * SLOW, easing: EASE_OUT }))
```

`EASE_OUT` = `cubic-bezier(0.23, 1, 0.32, 1)` (`src/overlay/tokens.ts:228`). Keep `100 * SLOW`: this is a JS animation, so it scales by `SLOW` itself.

## Repo conventions to follow

- Exemplar for a WAAPI call with the token: `src/overlay/Notch.tsx:214` — `{ duration: 120 * SLOW, easing: EASE_OUT, fill: 'forwards' }`.

## Steps

1. In `src/overlay/Overlay.tsx` line 7, add `EASE_OUT` to the `./tokens` import.
2. In line 707, change `easing: 'ease'` to `easing: EASE_OUT`.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.
- Do NOT change the instant paths (`instant || input.key`, `s.hidden`).

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: hide the overlay, then show it again with a click (not ⌥H), with `&slow=10`:
  - Layers come back mostly visible early, then settle.
  - ⌥H still shows and hides instantly.
- **Done when**: tsc passes and `grep -n "easing: 'ease'" src/overlay/Overlay.tsx` returns nothing.
