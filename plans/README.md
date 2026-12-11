# Animation plans

Written 2026-12-09 by improve-animations from an audit of `src/overlay`. Not a git repo, so plans carry a date instead of a commit.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Jump to new findings instantly from the keyboard](001-keyboard-jump-no-smooth-scroll.md) | MEDIUM | DONE |
| 002 | [Alert swap fades in on the ease-out](002-alert-swap-ease-out.md) | MEDIUM | DONE |
| 003 | [Locked skill rows enter on the ease-out, 200ms](003-locked-skill-row-ease-out.md) | MEDIUM | DONE |
| 004 | [Rail tooltip fades in on the ease-out](004-rail-tooltip-ease-out.md) | MEDIUM | DONE |
| 005 | [Agent typing bubble enters on the ease-out](005-typing-bubble-ease-out.md) | LOW | DONE |
| 006 | [Showing the overlay again fades in on the ease-out](006-show-again-fade-ease-out.md) | LOW | DONE |
| 007 | [Delete three unused easing tokens](007-delete-unused-curve-tokens.md) | LOW | DONE |

## Order and dependencies

Run them in number order. None depends on another, and no two edit the same line. 002 and 003 both edit `sections.tsx` (lines 286 and 1008), and 001 does too (line 462): run those three one after another, not in parallel.

## Settled, not in these plans

The /motion picks (memory: overlay-motion-picks) stay as they are: the pin pulse on row hover, the notch's breathing "working it out" text, popup and page height on the 400ms spring, and the panel open/close timing.
