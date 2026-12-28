// What was said, worked out without a round trip: which words point at the
// page, and whether it's a command or a design brief. No DOM here, so it's testable.
import type { CheckId, Kind } from './link'

/** Words that mean "look where I'm pointing". */
const POINT = /^(this|these|here|that|those|there)$/
/** After these, a pointing word is a thing to borrow from, not the thing to change. */
const BORROW = /^(like|as|match|matches|matching|from|with|than|follow|following|using|echo|echoes)$/
const NOUNS: Record<string, string> = {
  table: 'table, [role=table], [role=grid]', list: 'ul, ol, dl, [role=list]', row: 'tr, li, [role=row]', item: 'li, tr, article', card: 'article, li, [class*=card i], [class*=tile i], [class*=stat i]',
  section: 'section, article, aside, form', header: 'header, thead, [role=banner]', footer: 'footer', nav: 'nav, header', navigation: 'nav, header', menu: 'nav, menu, [role=menu]', bar: 'header, nav, footer, [role=toolbar]', sidebar: 'aside, nav',
  form: 'form, fieldset', field: 'label, input, textarea, select', button: 'button, a, [role=button]', buttons: 'div, footer, form, section', link: 'a', image: 'img, picture, figure', heading: 'h1, h2, h3, h4, h5, h6', title: 'h1, h2, h3, h4, h5, h6',
  page: 'main, body > *', screen: 'main, body > *', layout: 'main, body > *',
}

/** "these cards" are what holds the cards; "this card" is the one. */
const nounOf = (w: string) => (Object.hasOwn(NOUNS, w) ? NOUNS[w] : w.endsWith('s') && Object.hasOwn(NOUNS, w.slice(0, -1)) ? `:has(> :is(${NOUNS[w.slice(0, -1)]}))` : undefined)

export interface Said {
  /** Where it is in the text, to draw it there. */
  start: number
  end: number
  word: string
  /** A CSS selector for the kind of thing they named after it: "this table". */
  noun?: string
  role: 'change' | 'borrow'
}

/** Every pointing word in the order it was said. */
export function pointers(text: string): Said[] {
  const words = [...text.matchAll(/[\p{L}\p{N}'’]+/gu)].map((m) => ({ w: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length }))
  const out: Said[] = []
  words.forEach(({ w, start, end }, i) => {
    if (!POINT.test(w)) return
    // "a list that shows", "so that", "there is": grammar, not pointing.
    const next = words[i + 1]?.w ?? ''
    const prev = words[i - 1]?.w ?? ''
    if (w === 'there' && /^(is|are|was|were|should|will|could|can|s|'s)$/.test(next)) return
    const borrow = words.slice(Math.max(0, i - 2), i).some((x) => BORROW.test(x.w))
    // The noun may have one adjective before it: "this whole page".
    const at = [1, 2].find((n) => words[i + n] && nounOf(words[i + n].w))
    if (w === 'that' && !borrow && !at && next && /^\p{L}/u.test(prev) && !/^(make|change|move|put|turn|take|fix|and|redesign|swap|drop|remove|is|do)$/.test(prev)) return
    const noun = at ? words[i + at] : undefined
    out.push({ start, end: noun?.end ?? end, word: text.slice(start, noun?.end ?? end), noun: noun && nounOf(noun.w), role: borrow ? 'borrow' : 'change' })
  })
  return out
}

export type Command =
  | { do: 'next' | 'previous' | 'original' | 'keep' | 'undo' | 'stop' | 'close' | 'forget' }
  | { do: 'show'; take: number }

const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']
const COUNT = ['one', 'two', 'three', 'four', 'five', 'six']

/**
 * A command only when it's the whole of what was said: "keep it" keeps, "keep
 * it calmer" is a brief. Writing to your code should never be a guess.
 */
export function command(text: string, takes: string[]): Command | null {
  const t = text.toLowerCase().replace(/[.,!?“”"]/g, '').replace(/\s+/g, ' ').trim()
  if (/\b(never ?mind|scratch that|forget it)$/.test(t)) return { do: 'forget' }
  const s = t.replace(/^(ok|okay|yes|yeah|right|great|nice|um|uh|so|and|now|please|can you|let's|lets)\s+/g, '').replace(/\s+(please|now|thanks)$/g, '')
  if (/^((show( me)?|go to) )?(the )?next( one| take)?$/.test(s)) return { do: 'next' }
  if (/^((show( me)?|go) )?(the )?(previous|back)( one| take)?$/.test(s)) return { do: 'previous' }
  if (/^((show( me)?|go back to|back to) )?(the )?original$/.test(s)) return { do: 'original' }
  if (/^keep (it|this|this one|that|that one)$/.test(s)) return { do: 'keep' }
  if (/^undo( it| that| this)?$/.test(s)) return { do: 'undo' }
  if (/^stop( it| that| drawing)?$/.test(s)) return { do: 'stop' }
  if (/^(close|close it|close this|done|i'?m done)$/.test(s)) return { do: 'close' }
  const which = /^(?:(?:show|see|go to|open|try)(?: me)? )?(?:the |number |take )*(.+?)(?: one| take)?$/.exec(s)?.[1] ?? ''
  const at = [takes.findIndex((n) => n.toLowerCase() === which), ORDER.indexOf(which), COUNT.indexOf(which), /^[1-6]$/.test(which) ? Number(which) - 1 : -1].find((n) => n >= 0)
  // Asking for one that isn't there is still asking, not a brief.
  return at !== undefined ? { do: 'show', take: at } : null
}

/** The job a spoken brief asks for. Exploring is the default. */
export function kindOf(text: string): Kind {
  const t = text.toLowerCase()
  if (/\b(empty|loading|error|overflow\w*)\b.*\bstates?\b|\b(all|missing|other|every) (the )?states?\b/.test(t)) return 'states'
  if (/\b(responsive|every screen|all screens|(work|works|fit|fits|look good|hold up)\b.*\b(phones?|mobile|small screens?))\b/.test(t)) return 'fit'
  if (/\b(clean (this |it |that )?up|clean up|tidy|design system|(in)?consistent)\b/.test(t)) return 'tidy'
  return 'explore'
}

/** Asking how something is, not for it to change: "check this on a phone", "how fast is this page". */
export function checkOf(text: string): CheckId | null {
  const t = text.toLowerCase()
  if (/\b(how (fast|slow)|why is .*\bslow|(check|test|measure) .*\b(speed|performance|load(ing)? time)|(performance|speed) (stats|check|test))\b/.test(t)) return 'speed'
  if (/\b(check|test|what breaks|does (this|it|the)( \w+)? (work|fit|hold)|how does .*\blook)\b.*\b(phones?|mobile|tablets?|screens?|screen sizes|widths?|responsive\w*|breakpoints?)\b|\bwhat breaks\b/.test(t)) return 'responsive'
  return null
}

/** A plugin asked for by name: "use taste skill on this card". Its dashes are spoken as spaces. */
export function pluginOf(text: string, plugins: { id: string; name: string }[]): string | null {
  const plain = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  const t = plain(text)
  return [...plugins].sort((a, b) => b.name.length - a.name.length).find((p) => [' use', ' using', ' run', ' with'].some((v) => t.includes(`${v}${plain(p.name)}`) || t.includes(`${v} the${plain(p.name)}`)))?.id ?? null
}

const DEVICES: [RegExp, number][] = [[/^small (phone|mobile|screen)$/, 320], [/^(i?phone|mobile|phone screen|mobile screen)$/, 390], [/^(tablet|ipad)$/, 768], [/^(laptop|small laptop)$/, 1024], [/^(desktop|computer|big screen|large screen)$/, 1440]]
/**
 * Asking to look at the page at another size, when that's all that was asked:
 * "show me this on a phone", "see it at 600 pixels". 0 is back to normal.
 */
export function viewOf(text: string): number | null {
  const t = text.toLowerCase().replace(/[.,!?]/g, '').replace(/\s+/g, ' ').trim()
  if (/^(go |take me )?back to (normal|full (width|size|screen)|my (page|screen))$|^full (width|size)$/.test(t)) return 0
  const m = /^(?:(?:can you|please|now|and|ok|okay|let me|let's) )*(?:show|see|view|preview|open|look at|try)(?: me)?(?: (?:this|it|that|the|page|screen|site|app|design|take|how|looks?))* (?:on|at|in) (?:(?:a|an|the|my) )?(.+)$/.exec(t)
  if (!m) return null
  const px = /^(\d{3,4}) ?(?:px|pixels?)?(?: wide)?$/.exec(m[1])
  if (px) return Math.min(1920, Math.max(240, Number(px[1])))
  return DEVICES.find(([re]) => re.test(m[1]))?.[1] ?? null
}
