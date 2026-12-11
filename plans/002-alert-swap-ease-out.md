# 002 — Alert swap fades in on the ease-out

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 1 file, 1 line

## Problem

When one alert in the panel replaces another (paging between alerts, or a new one arriving on top), the new card fades in on the browser's plain `ease`. Entering elements use the strong ease-out in this overlay; plain `ease` is reserved for hover and colour changes. The container just above it already uses `EASE_OUT`.

```tsx
// src/overlay/sections.tsx:285-286 — current
      animation: still || born.current.had || input.key ? undefined : `ov-section-in 200ms ${EASE_OUT} 50ms backwards` }}>
      <div key={top.id} style={{ animation: top.id === born.current.top || input.key ? undefined : `ov-section-in ${M.sectionMs}ms ease` }}>
```

## Target

```tsx
      <div key={top.id} style={{ animation: top.id === born.current.top || input.key ? undefined : `ov-section-in ${M.sectionMs}ms ${EASE_OUT}` }}>
```

`EASE_OUT` = `cubic-bezier(0.23, 1, 0.32, 1)` (`src/overlay/tokens.ts:228`). Duration stays `M.sectionMs` (120ms). `ov-section-in` is opacity only; keep it.

## Repo conventions to follow

- Curves come from `src/overlay/tokens.ts`; never type a cubic-bezier inline. `EASE_OUT` is already imported in `sections.tsx` (line 7).
- Exemplar: line 285 directly above.

## Steps

1. In `src/overlay/sections.tsx` line 286, replace `ms ease` with `ms ${EASE_OUT}` inside the `ov-section-in` animation string.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: open a state with two or more alerts (scenarios in `src/overlay/scenarios.tsx` that show page dots under the alert), add `&slow=10` to the URL, and page between them with the mouse:
  - The new alert is mostly visible early in the fade and settles softly; it no longer starts slowly.
  - From the keyboard there is still no animation.
- **Done when**: the string reads `ov-section-in ${M.sectionMs}ms ${EASE_OUT}` and tsc passes.
