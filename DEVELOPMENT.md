# Working on Balloon

How the repo works. To use Balloon in your app, see the [README](README.md).

Clickable prototype of every surface in `PROTOTYPE.md`. Balloon has no checks of its own: findings come only from skills you run, through your agent. Fix, replies and skill runs can go to a real agent (below). Without one, everything runs on mocked data.

```
npm install
npm run dev        # http://localhost:3210
```

## Connect your agent

`server/balloon-server.mjs` is an MCP server with no dependencies. `.mcp.json` registers it for Claude Code in this folder, so starting `claude` here starts it (approve the `balloon` server when asked). Any other MCP client can run `node server/balloon-server.mjs`.

**Another project:** Settings → **Set up your agent** has a prompt to paste into your agent there, and the same command for a terminal: `node "<this folder>/server/balloon-server.mjs" setup` adds Balloon to that project's `.mcp.json` (keeping what's in it; it refuses a `.mcp.json` that isn't valid JSON). Start a new agent session in that project and approve the server. The page's status line turns to "Connected to …" by itself.

1. Press Fix (or Fix all) on a finding. It shows **Sent**.
2. Ask your agent: "fix my Balloon findings". It calls `balloon_get_findings` (the button shows **Fixing…**), changes the code, then `balloon_mark_fixed` with a one-line note, or `balloon_couldnt_fix` with the reason.
3. The finding shows **Fixed** with the agent's note, or **Couldn't fix** with its reason. Balloon takes the agent's word: there are no built-in checks to run again.

Replies work the same way: a message on a finding's thread waits on the server ("Sent. Your agent answers when you ask it to check Balloon."), `balloon_get_findings` hands it to the agent along with the conversation so far, and `balloon_reply` puts the answer in the thread. Asked to fix it in the thread, the agent edits the code and calls `balloon_mark_fixed`. The server keeps each conversation, so it survives a page reload, for as long as the agent's session lasts.

Skill runs too. Connected, the Skills list is read from your skill folders (`~/.agents/skills`, `~/.claude/skills`, `.claude/skills` here, and `.agents/skills` here and in each parent up to the repository's root). Run sends the skill to the server with the page's address, width and an outline of the page (each visible element's selector, text, size and the styles a design skill looks at, at most 300). Your agent reads the skill's own `SKILL.md` (its path comes from the server's list, never from the page), reviews the page, and reports with `balloon_report_findings`, then `balloon_finish_run`. Findings appear as they're reported; one whose selector matches nothing on the page is dropped. In Fix mode the agent also fixes each one and marks it fixed. Stop tells the agent to stop.

**Search skills.sh.** The Skills search field also searches skills.sh (from 2 characters), under your own matches. It uses the public endpoint `npx skills find` uses, with the same multi-word ranking (`server/registry.mjs`). Results are cached for 5 minutes, identical searches share one request, and while a query loads the results of what you typed a moment ago are narrowed in place, so the list never blanks. Requests time out at 3s; a dropped connection or a 5xx is retried once; rate limits, offline and timeouts each say so, and earlier results stay up when a search fails. Install runs `npx skills add <owner/repo> --skill <name> -g -a claude-code` through the server (only plain owner/repo sources and skill names, no shell), then rescans. With no server running, search goes through the dev server (`app/api/skills-search`) and Install becomes "Command", which copies that line. ↑↓ move through results; a row opens its skills.sh page.

The server listens on `127.0.0.1:4848` (`BALLOON_PORT` to change; `NEXT_PUBLIC_BALLOON_PORT` for the page), only answers pages served from this machine, and exits when the agent's session ends. With no server running, Balloon uses the prototype's mocked agent, so the State control and `/review` work as before.

## The npm package

`npm run build` bundles `src/index.tsx` into `dist/` (`scripts/build.mjs`); `npm pack` typechecks and builds first. The package holds `dist/`, the server and its search module, nothing else.

The demo and the package share one source. `DEMO` (`src/overlay/demo.ts`) is on in this repo's app, through `next.config.mjs`, and off in the package: no stand-in agent, made-up skills, State control or URL flags (`?frame`, `?slow`, `?first`). Put anything that pretends to be an agent inside `if (DEMO)`, not after an early return, or it stays in the bundle. The build stops if it finds demo text in the output.

## Layout

- `app/page.tsx`: demo landing page with planted problems (low-contrast `p.hero-sub`, h1 → h3 skip, 30px `.cta-secondary`, off-grid `.card-offgrid`).
- `src/overlay/Overlay.tsx`: the one `<Overlay />` mount. Run engine, the agent link, keyboard.
- `src/overlay/store.tsx`: one reducer for all state; the notch state is derived from it.
- `src/overlay/Notch.tsx`, `Panel.tsx`, `sections.tsx`, `Pins.tsx`, `FindingCard.tsx`: the surfaces.
- `src/overlay/StateControl.tsx`: prototype-only "State" control (top-left).
- `src/overlay/scenarios.tsx`: prototype-only list of every state, used by the review page.
- `app/review/page.tsx`: prototype-only review page (`/review`).
- `app/motion/`: prototype-only motion page (`/motion`): every animation and loading state on the surface it lives on, with five ways to play each. A is how the overlay moved before the picks; the option marked Ships is what the overlay does now (mostly E, which follows Emil Kowalski's rules; page push is C, loading is B, the pin call-out and thread message stay A). Picks are kept in this browser and copied as text. Nothing there changes the overlay.
- `src/overlay/tokens.ts`: colours, radii, type and motion tokens.
- `src/overlay/dom.ts`: a stable selector for an element, and telling dev-tool chrome from the page.
- `mock/`: `skills.ts`, `findings.ts`. Used when no agent is connected.
- `server/registry.mjs`: skills.sh search (cache, shared requests, ranking, retries), used by the server and by `app/api/skills-search` (prototype only).
- `server/balloon-server.mjs`: the Balloon server (MCP for the agent, local HTTP for the page). `src/overlay/agentLink.ts` is the page's side.

## Adding an alert

- **Panel:** add an entry to `useAlerts()` in `sections.tsx` (mark colour, title, one line of detail, at most one action, optional dismiss). Every alert uses the same platter in the slot above the footer; more than one stack, with the next peeking out below.
- **Notch:** add an entry to `messageFor()` in `Notch.tsx` (dot, words, optional action). The notch sizes itself to the words.
- **Lists:** rows fold in and out (`useWithLeaving` + `Fold` in `ui.tsx`), so rows below glide instead of jumping.
- **Elevation:** `smooth()` in `tokens.ts`, Florian Kiem's Smooth Shadow scale (MIT) with the 1px edge folded into the last layer.

## Review page

`/review` shows every state in a live frame of the app (`/?frame=1&state=<id>&theme=light|dark`), plus the states not built yet. A frame holds its state and doesn't read or save your preferences.

Comments use Agentation, a dev dependency loaded only on `/review`. Nothing under `src/overlay` imports it, so it can't ship with the overlay. Its licence (PolyForm Shield) bars using it to provide a competing product, so keep it to this review page.

## Debug

Add `?slow=10` to the URL to play every overlay motion at 0.1x (CSS animations and transitions, the panel's open and close, and the timers that wait on them).
