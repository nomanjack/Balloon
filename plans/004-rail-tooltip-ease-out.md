# 004 — Rail tooltip fades in on the ease-out

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 1 file, 1 line

## Problem

The tooltip beside the panel's rail icons fades in on plain `ease`. The notch's tooltip, the same kind of element, uses `EASE_OUT`. The rail tooltip was just reduced to a fade with no slide and an instant exit; keep that, change only the curve.

```tsx
// src/overlay/Panel.tsx:610 — current
            transition: tip && place ? `opacity ${M.tooltip} ease` : 'none',
```

## Target

```tsx
            transition: tip && place ? `opacity ${M.tooltip} ${EASE_OUT}` : 'none',
```

`M.tooltip` stays `'135ms'`. `EASE_OUT` = `cubic-bezier(0.23, 1, 0.32, 1)`, already imported in `Panel.tsx` (line 5).

## Repo conventions to follow

- Exemplar: `src/overlay/Notch.tsx:284` — `` `opacity 125ms ${EASE_OUT} 150ms, ...` ``.

## Steps

1. In `src/overlay/Panel.tsx` line 610, replace the word `ease` at the end of the template string with `${EASE_OUT}`.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.
- Do NOT add a transform, delay or exit transition back to this tooltip.

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: open the panel, hover a rail icon with `&slow=10`:
  - The tooltip reaches near-full opacity early, then settles; no movement.
  - Moving to the next rail icon keeps it showing; moving off hides it at once.
- **Done when**: the transition reads `opacity ${M.tooltip} ${EASE_OUT}` and tsc passes.
