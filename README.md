# Balloon

Design review on your running app. Balloon pins each finding to the exact element, and hands the fix to your coding agent.

Named after Balloon Help from System 7: point at anything and it tells you about that exact element.

## Install

```bash
npm install -D balloon-help
```

Mount it once, anywhere in your app:

```tsx
import { Balloon } from 'balloon-help'

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Balloon />
      </body>
    </html>
  )
}
```

It works with React 18 and 19, in Next.js, Vite and other bundlers. It's a development tool: production builds render nothing. If your production install skips dev dependencies but still builds the app, install it without `-D`.

The first time it opens on your page, Balloon looks for one thing worth fixing by itself: text that's hard to read, or a button that's too small to tap. Everything after that comes from skills you run.

## Connect your agent

In your project folder:

```bash
npx -y balloon-help setup
```

This adds Balloon to the project's `.mcp.json` and keeps what's already there. Start a new agent session in that folder and approve the `balloon` server. Claude Code reads `.mcp.json` by itself; in any other MCP client, add the command `npx -y balloon-help`.

Then:

1. **Run a skill** from the Skills tab, and ask your agent to check Balloon. It reviews the page with that skill, and findings appear as pins.
2. **Press Fix**, and ask your agent: "fix my Balloon findings". It changes the code and marks each one fixed, with a note.
3. **Reply** on a finding to ask about it or change the plan.

Balloon doesn't start your agent for you: it works when you ask it to. "Fixed" is your agent's word, so look at the change.

Skills are read from `~/.agents/skills`, `~/.claude/skills` and your project's `.claude/skills`. You can also find and install more from [skills.sh](https://skills.sh) in the panel.

## What it can see and do

- The server listens on `127.0.0.1` only, answers only pages on `localhost`, and stops when your agent's session ends.
- When you run a skill, your agent gets an outline of the page: up to 300 visible elements with their selectors, text, sizes and styles.
- Searching for skills sends your search to skills.sh, and a skill's page loads its details from GitHub.
- Installing a skill runs `npx skills add` on your machine. Skills are instructions your agent follows, so install ones you trust.
- Settings are kept in your browser. Balloon has no analytics.

## Shortcuts

| Keys | What it does |
| --- | --- |
| `⌥H` | Hide or show Balloon |
| `⌥R` | Run the last skill again |
| Hold `⌥` | Click through pins |
| `1` `2` `3` `,` | Skills, Findings, skills.sh, Settings (panel open) |
| `Esc` | Close |

## Another port

The server uses port 4848. To change it, set `BALLOON_PORT` for the server in `.mcp.json` and pass the same number to the page:

```json
{ "mcpServers": { "balloon": { "command": "npx", "args": ["-y", "balloon-help"], "env": { "BALLOON_PORT": "4900" } } } }
```

```tsx
<Balloon port={4900} />
```

Only one agent session can use a port at a time.

## Working on Balloon

See [DEVELOPMENT.md](https://github.com/nomanjack/Balloon/blob/main/DEVELOPMENT.md).

## License

MIT
