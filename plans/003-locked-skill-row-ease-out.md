# 003 — Locked skill rows enter on the ease-out, 200ms

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 1 file, 1 line

## Problem

While a scan runs, skill rows render `locked` and play `ov-row-in` (opacity plus a 3px drop) over 250ms on plain `ease`. It is an entrance, so it should use the strong ease-out, and 250ms is longer than the overlay's other row entrances (150–200ms).

```tsx
// src/overlay/sections.tsx:1008 — current
    <Row first={first} onClick={() => d({ type: 'sub', sub: { kind: 'skill', id: k.id } })} style={locked ? { animation: 'ov-row-in .25s ease both' } : undefined}>
```

## Target

```tsx
    <Row first={first} onClick={() => d({ type: 'sub', sub: { kind: 'skill', id: k.id } })} style={locked ? { animation: `ov-row-in 200ms ${EASE_OUT} both` } : undefined}>
```

`EASE_OUT` = `cubic-bezier(0.23, 1, 0.32, 1)` (`src/overlay/tokens.ts:228`). Keep `both` and keep the keyframe `ov-row-in` (`tokens.ts:385`; it already has a Reduce Motion copy that drops the travel).

## Repo conventions to follow

- Do not multiply by `SLOW` here: `?slow=N` slows CSS animations through the Web Animations API in `Overlay.tsx`.
- Exemplar: `src/overlay/sections.tsx:1206` — ``animation: `ov-section-in 150ms ${EASE_OUT}` ``.

## Steps

1. In `src/overlay/sections.tsx` line 1008, change `'ov-row-in .25s ease both'` to the template string `` `ov-row-in 200ms ${EASE_OUT} both` ``.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: open the Skills page and start a scan (or use a scenario in `src/overlay/scenarios.tsx` where a run is in progress), with `&slow=10`:
  - Locked rows appear quickly and settle the last pixel softly; the drop is 3px at most.
  - With Reduce Motion on (DevTools → Rendering), they only fade.
- **Done when**: the style reads `ov-row-in 200ms ${EASE_OUT} both` and tsc passes.
