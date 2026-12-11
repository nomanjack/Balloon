# 007 — Delete three unused easing tokens

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: LOW
- **Category**: Cohesion & tokens
- **Estimated scope**: 1 file, 3 lines

## Problem

`src/overlay/tokens.ts` exports three curves nothing uses. They sit beside the real tokens (`EASE_OUT`, `EIO`, `DRAWER`) and invite someone to pick the wrong one.

```ts
// src/overlay/tokens.ts:217, 233, 234 — current
export const EASE_MORPH = 'cubic-bezier(0.19,1,0.22,1)'
export const EASE_HOUSING = 'cubic-bezier(0.26,0.08,0.25,1)' // Rover toolbar housing height (uilabs)
export const EASE_IO = 'cubic-bezier(0.42,0,0.58,1)' // easeInOut, the Rover toolbar's content curve
```

## Target

Those three lines are gone. Everything else in `tokens.ts` stays, including `EASE_POP`, `EASE_PIN`, `SPRING` and `SPRING_MS`: `app/motion/specs.tsx` imports them to replay the "Before" options on `/motion`.

## Repo conventions to follow

- The previous cleanup removed unused keyframes the same way: delete the definition, then grep the whole app to prove nothing referenced it.

## Steps

1. From `/Users/macbook/overlay-prototype/overlay`, run `grep -rnw "EASE_MORPH\|EASE_HOUSING\|EASE_IO" src app`. Expect hits only on the three definition lines in `src/overlay/tokens.ts`. If anything else matches, STOP and report.
2. Delete those three lines from `src/overlay/tokens.ts`.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.
- Do NOT delete `EASE_POP`, `EASE_PIN`, `SPRING` or `SPRING_MS`.

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- Re-run the grep from step 1 → no results.
- Open http://localhost:3210/motion → it renders, and its "Before" options still play.
- **Feel check**: none needed; nothing on screen changes.
- **Done when**: the three tokens are gone, the grep is empty, tsc passes and `/motion` loads.
