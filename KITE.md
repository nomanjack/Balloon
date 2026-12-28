# Kite

Design by pointing and talking, on your running app. Built from Balloon: the same notch, panel, balloons and cards. A design is a balloon on the page, a kind of design is a skill, and changing a take is a reply on its card.

Hold `⌥K`, point at things, and say what you want:

> "Make **this table** calmer, like **that list**."

Kite knows what "this" and "that" were, because it knows where your pointer was when you said them. Three designers draw at once, and each take appears in place on the real page, in your styles, with your content. Say "next", "the third one", or just what to change. Say "keep it" and it's written into your code.

## Try it

```
npm install
npm run dev     # then open http://localhost:3210/kite
npm run kite    # in a second terminal; leave it running
```

Needs [Claude Code](https://claude.com/claude-code), signed in, and Chrome, Edge or Safari for voice. Each take is a Claude Code run, on your plan or key. In a browser without speech, `⌥R` lets you point and type. The page at `/kite` is a white wireframe, so takes come back as wireframes too.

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

## What it measures

| Say, or run from Skills | You get |
| --- | --- |
| "Test responsiveness" or "What breaks on a phone?" (Responsive) | Your page goes from 320 to 1440px in front of you. What runs off the screen, things that overlap, cut-off text and targets too small to tap are outlined, then listed |
| "Show me this on a tablet", "See it at 600 pixels" | Your page at that width, live: scroll it, click it, drag its edge or press ← →. The notch says what breaks as you go. Point and talk there like anywhere else, and it's designed for that width first. Takes show there too. Esc goes back |
| "How fast is this page?" (Speed) | When the main content shows, what moves, slow clicks, oversized images. The numbers are on the skill's page |

Each problem is a balloon on the element that causes it, and Fix changes your code. After a Responsive fix the page is measured again, and the card says whether the problem is gone. Every take is tried at the same widths, too: its card says "Holds from 320 to 1440px", or where it breaks, with Make it fit.

No agent runs until you press Fix. Speed is measured on your development build, so it's slower than the real thing: use it to find what's slow, not to report a score. Responsive needs an app that can load in a frame. It sees things that land on each other in the page's normal flow, but not ones placed by hand (`position: absolute`, negative margins), because those are often meant.

## Plugins

A plugin is a skill: a folder with a `SKILL.md`, in `.claude/skills` in your project or your home folder (`.agents/skills` works too). Each one is listed under Plugins. Run it, or say "use calm tables on this", and one designer draws a take by its rules. Skills written for something else are listed as well.

## Talking to it

While you look at a take, anything you say changes that take. Point at something else to start there.

Commands only count when they're all you said: "keep it" keeps, "keep it calmer" is a change. Hold `⌥K` and let go to send, or tap it and pause. Clicking something while you talk pins it.

## What it can see and do

- The server listens on `127.0.0.1` and answers only pages on `localhost`.
- Fix, on something a check found, runs the same builder straight away, and can be undone the same way.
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
- `src/kite/measure.ts`: what breaks at which width, and what's slow. No agent.
- `src/kite/Kite.tsx`: the engine. It turns designs into Balloon's findings and answers its buttons, through `src/overlay/extension.ts`.
- `server/kite-prompts.mjs`: the briefs. Change these to change how it designs.
- `npm test` runs the server with a stand-in agent.
