/**
 * The demo app in this repo (set in next.config.mjs), with its stand-in agent,
 * made-up skills, State control and URL flags. The npm build turns it off, and
 * everything behind it is dropped: in your app, only your own agent answers.
 */
export const DEMO = process.env.NEXT_PUBLIC_BALLOON_DEMO === '1'

/** This package's name on npm, filled in by scripts/build.mjs. */
export const PACKAGE = process.env.BALLOON_PACKAGE ?? 'balloon'
