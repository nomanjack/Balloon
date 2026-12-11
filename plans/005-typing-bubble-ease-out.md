# 005 — Agent typing bubble enters on the ease-out

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: LOW
- **Category**: Easing & duration
- **Estimated scope**: 1 file, 1 line

## Problem

In a finding's thread, the "Agent is replying" bubble enters with `ov-row-in` on plain `ease`. It is an entrance, so it should use the strong ease-out like the rest of the card.

```tsx
// src/overlay/FindingCard.tsx:312 — current
    <div aria-label="Agent is replying" style={{ alignSelf: 'flex-start', display: 'flex', gap: 4, padding: '12px', borderRadius: 12, background: C.fill, animation: 'ov-row-in .2s ease' }}>
```

## Target

```tsx
    <div aria-label="Agent is replying" style={{ alignSelf: 'flex-start', display: 'flex', gap: 4, padding: '12px', borderRadius: 12, background: C.fill, animation: `ov-row-in 200ms ${EASE_OUT}` }}>
```

`EASE_OUT` is already imported in `FindingCard.tsx` (line 6). Duration unchanged (200ms).

## Repo conventions to follow

- Exemplar: `src/overlay/FindingCard.tsx:220` — `animation: sawFix ? `ov-blur-in 150ms ${EASE_OUT} both` : undefined`.
- This is NOT the "You reply in a thread" motion picked on `/motion` (message bubbles); leave message animations alone.

## Steps

1. In `src/overlay/FindingCard.tsx` line 312, change `'ov-row-in .2s ease'` to `` `ov-row-in 200ms ${EASE_OUT}` ``.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.
- Do NOT change the three dots' `ov-breathe` loop (lines 314-316).

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: open a finding's popup, reply in its thread (with an agent linked, or a scenario that shows the typing bubble), with `&slow=10`:
  - The bubble is visible almost at once and settles its 3px drop softly.
- **Done when**: the style reads `ov-row-in 200ms ${EASE_OUT}` and tsc passes.
