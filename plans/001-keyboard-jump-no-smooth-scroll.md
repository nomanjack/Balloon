# 001 — Jump to new findings instantly when triggered from the keyboard

- **Status**: DONE (2026-12-09)
- **Commit**: none (not a git repo); written 2026-12-09
- **Severity**: MEDIUM
- **Category**: Purpose & frequency (keyboard actions never animate)
- **Estimated scope**: 1 file, 1 line

## Problem

In the panel's footer, the "N new" link scrolls the findings list to the first finding from the last run. It always uses the browser's smooth scroll, even when the link is activated with Enter or Space. In this overlay, keyboard actions never animate (the only exception is the page glide to a finding, which is a different code path in `Overlay.tsx` and is NOT in scope).

```tsx
// src/overlay/sections.tsx:460-463 — current
  const jump = () => {
    const first = groupFindings(s).flatMap((g) => g.items).find((f) => isFromLastRun(s, f))
    if (first) ovQuery(`[data-overlay="panel"] [data-finding-row="${CSS.escape(first.id)}"]`)?.scrollIntoView({ block: 'center', behavior: reduced() ? 'instant' : 'smooth' })
  }
```

## Target

```tsx
    if (first) ovQuery(`[data-overlay="panel"] [data-finding-row="${CSS.escape(first.id)}"]`)?.scrollIntoView({ block: 'center', behavior: reduced() || input.key ? 'instant' : 'smooth' })
```

## Repo conventions to follow

- `input` is the shared object from `src/overlay/ui.tsx`; `input.key` is true when the last input came from the keyboard. It is already imported in `sections.tsx` (line 8: `import { ..., input, ... } from './ui'`).
- Exemplar: `src/overlay/sections.tsx:1346` — ``transition: input.key ? 'none' : `transform .2s ${EIO}` ``.

## Steps

1. In `src/overlay/sections.tsx`, in `jump` (around line 462), change `behavior: reduced() ? 'instant' : 'smooth'` to `behavior: reduced() || input.key ? 'instant' : 'smooth'`.

## Boundaries

- Do NOT touch any other file or line. Motion values only: no markup, copy or layout changes.
- Do NOT add dependencies, and do NOT change `/motion` (`app/motion/specs.tsx`).
- Do NOT edit `app/page.tsx` or `globals.css` (they are intentional test targets).
- If the code at the cited line does not match the excerpt above, STOP and report instead of improvising.
- Do NOT touch `glide` / `scrollToFinding` in `Overlay.tsx`.

## Verification

- **Mechanical**: from `/Users/macbook/overlay-prototype/overlay`, run `npx tsc --noEmit -p .` → no errors. Open http://localhost:3210 (dev server "overlay" in `.claude/launch.json`) → page loads with no console errors.
- **Feel check**: open the panel in a state with new findings from a run (e.g. `/?frame=1&state=<a scenario with runResult.added>` from `src/overlay/scenarios.tsx`, or run a skill). Tab to the "N new" link:
  - Press Enter → the list is at the first new finding in the same frame, with no scroll motion.
  - Click it with the mouse → it still scrolls smoothly.
- **Done when**: the one-line change is in, tsc passes, and both checks hold.
