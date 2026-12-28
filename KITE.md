# Kite

Design by pointing and talking, on your running app. Built from Balloon: the same notch, panel and look, with designers behind it instead of a checklist.

Hold `⌥K`, point at things, and say what you want:

> "Make **this table** calmer, like **that list**."

Kite knows what "this" and "that" were, because it knows where your pointer was when you said them. Three designers draw at once, and each take appears in place on the real page, in your styles, with your content. Say "next", "the third one", or just what to change. Say "keep it" and it's written into your code.

## Try it

```
npm install
npm run dev     # then open http://localhost:3210/kite
npm run kite    # in a second terminal; leave it running
```

Needs [Claude Code](https://claude.com/claude-code), signed in, and Chrome, Edge or Safari for voice. Each take is a Claude Code run, on your plan or key. In a browser without speech, `⌥P` lets you point and type.

## In your own app

Not on npm yet. From a checkout: `npm run build && npm pack`, then install that file in your app.

```tsx
import { Kite } from 'balloon-help/kite'

<Kite />
```

Then run `npx -p balloon-help kite` in the project. Mount Kite or Balloon on a page, not both: they share the notch.

## What it takes off your plate

| Say | You get |
| --- | --- |
| Anything about how it should be better | Three directions: Refine, Rethink, Leap |
| "Give me the empty and error states" | Empty, loading, error, overflowing with real-world content |
| "Make it work on a phone" | One design that holds from 320 to 1600px |
| "Clean this up" | Back on your tokens, contrast and headings fixed, missing states added |

While you look at a take, anything you say changes that take. Point at something else to start there.

Commands only count when they're all you said: "keep it" keeps, "keep it calmer" is a change. Hold `⌥K` and let go to send, or tap it and pause. Clicking something while you talk pins it.

## What it can see and do

- The server listens on `127.0.0.1` and answers only pages on `localhost`.
- Designers get the element, the page's CSS that applies to it, and what you pointed at. They can read your project (not `.env` files) and can't change it.
- Keep starts one builder that can edit files in the project, with no shell. Undo puts back exactly what was there, uncommitted work included, and refuses if you've edited those files since. It needs a git repository.
- Scripts and off-site files are removed from takes before they're shown.
- **Your voice:** your browser does the transcribing. Where it can do that on the device, Kite asks it to. Otherwise the audio goes to the browser maker's speech service. Settings says which.
- Takes are kept in `.kite/`, which git ignores.

| Setting | Default |
| --- | --- |
| `KITE_PORT` | 4849 (pass the same number to `<Kite port>`) |
| `KITE_DESIGNERS` | 4 at once |
| `KITE_MODEL` | Claude Code's own setting |

## In the code

- `src/kite/words.ts`: what was said. Which words point, commands, kinds of job. No DOM.
- `src/kite/voice.ts`: listening, and tying words to where the pointer was.
- `src/kite/page.ts`: reading an element for designers; standing a take in for it.
- `src/kite/Kite.tsx`: the engine and its panel pages, plugged in through `src/overlay/extension.ts`.
- `server/kite-prompts.mjs`: the briefs. Change these to change how it designs.
- `npm test` runs the server with a stand-in agent.
