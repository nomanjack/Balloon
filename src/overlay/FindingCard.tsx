'use client'
// The body of a finding: used by the on-page popup and the expanded detail pane.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Finding } from './model'
import { elementGone, useOv } from './store'
import { CHECK } from './check'
import { C, EASE_OUT, LINK, R, SP, T, nodeColor, SLOW, reduced } from './tokens'
import { Btn, Fold, Hold, I, GLIDE, MidEllipsis, Settle, Status, input as via, useScrollFade, wash } from './ui'
import { useExt } from './extension'
import { rangeLabel, sameLayout, windowWidth } from './host'

export function promptFor(f: Finding) {
  // The file is where the element is rendered; its styles may live elsewhere.
  return `Fix "${f.message}" on ${f.label}${f.file ? ` (rendered in ${f.file})` : ''}.${f.detail ? ` ${f.detail}.` : ''}${f.before && f.after ? ` Change ${f.before} to ${f.after}.` : ''}${f.width ? ` ${widthLine(f.width)}.` : ''} Reported by ${f.sourceName}.`
}

/** The agent's line once a fix lands (mocked from the finding until plumbing replaces it). */
export function fixNoteFor(f: { label: string; file?: string; before?: string; after?: string }) {
  const where = f.file ? ` in ${f.file}` : ''
  if (!f.before || !f.after) return `Updated ${f.label}${where}.`
  // "color: #a3a3a3" → "#595959" on the same property reads as one change.
  // The value may carry the property ("color: #a3a3a3") on one side or both.
  const prop = /^([\w-]+):\s*(.+)$/
  const b = prop.exec(f.before)
  const a = prop.exec(f.after)
  const name = b?.[1] ?? a?.[1]
  if (name && (!b || !a || b[1] === a[1])) return `Changed ${name} from ${b?.[2] ?? f.before} to ${a?.[2] ?? f.after}${where}.`
  return `Changed ${f.before} to ${f.after}${where}.`
}

/** "Seen at 1440px wide (the layout for 1280px and up)". */
function widthLine(w: number) {
  const r = rangeLabel(w)
  return `Seen at ${w}px wide${r ? ` (the layout for ${r})` : ''}`
}

/** Five lines of 18px and the field's 5px above and below. */
const FIELD_MAX = 100

export function FindingCard({ f, variant, notice, onDone }: { f: Finding; variant: 'popup' | 'detail'; notice?: React.ReactNode; onDone?: () => void }) {
  const { s, d, fix, connectToFix, reply, copyText, scrollToFinding } = useOv()
  const ext = useExt()
  const own = ext?.useSays().card(f)
  const [copied, setCopied] = useState<false | 'ok' | 'fail'>(false)
  const [threadOpen, setThreadOpen] = useState(f.thread.length > 0)
  const [draft, setDraft] = useState('')
  // Messages already there when the card opens arrive with it; only new ones animate in.
  const firstLen = useRef(f.thread.length).current
  const sentAtStart = useRef(!!f.replySent).current
  const input = useRef<HTMLTextAreaElement>(null)
  const card = useRef<HTMLDivElement>(null)
  // The field is as tall as what's in it, up to five lines, then it scrolls.
  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = '0px'
    const full = el.scrollHeight
    el.style.height = `${Math.min(FIELD_MAX, Math.max(28, full))}px`
    el.style.overflowY = full > FIELD_MAX ? 'auto' : 'hidden'
  }, [draft, threadOpen])
  const lastFocus = useRef(s.replyFocus)
  // The agent's answer grows out of its typing bubble: the bubble stays where
  // the dots were and only the words fade in, so nothing blinks out between.
  const typing = s.typingId === f.id
  const wasTyping = useRef(typing)
  const grown = useRef(new Set<number>())
  const last = f.thread.length - 1
  if (wasTyping.current && !typing && last >= firstLen && f.thread[last].from === 'agent') grown.current.add(last)
  useLayoutEffect(() => {
    wasTyping.current = typing
  }, [typing])
  // Esc folds the thread away: focus goes back to Reply, where it came from.
  const [refocus, setRefocus] = useState(false)
  useEffect(() => {
    if (!refocus) return
    setRefocus(false)
    ;[...(card.current?.querySelectorAll('button') ?? [])].find((b) => b.textContent === 'Reply')?.focus({ preventScroll: true })
  }, [refocus])

  useEffect(() => {
    if (s.replyFocus !== lastFocus.current && s.selectedId === f.id) {
      lastFocus.current = s.replyFocus
      openThread()
    }
  }, [s.replyFocus, s.selectedId, f.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Opened by you (Reply, or R): the thread folds in under the finding and the
  // field takes focus. Never on opening a card that already has a thread, and
  // never scrolling: the popup sits on the page, so a plain focus() scrolled
  // the page to it.
  const [unfold, setUnfold] = useState(false)
  const openThread = () => {
    if (threadOpen) return input.current?.focus({ preventScroll: true })
    setUnfold(true)
    setThreadOpen(true)
  }
  useEffect(() => {
    if (threadOpen && unfold) input.current?.focus({ preventScroll: true })
  }, [threadOpen, unfold])

  // Found by the first look, with no agent yet: one press connects it and has this fixed.
  const offer = f.source === CHECK && !s.agent
  const offered = useRef(offer).current
  const connecting = offer && s.agentConnecting
  const onFix = async (e?: unknown, copy = !offer) => {
    if (!s.agent) {
      if (!copy) return connectToFix(f.id)
      const ok = await copyText(promptFor(f))
      setCopied(ok ? 'ok' : 'fail')
      setTimeout(() => setCopied(false), 1400)
      return
    }
    fix(f.id)
  }
  const send = () => {
    const text = draft.trim()
    if (!text) return
    reply(f.id, text)
    setDraft('')
  }
  const lastYours = [...f.thread].reverse().find((m) => m.from === 'you')

  const color = nodeColor(f, s.settings.skillColors)
  const fixed = f.status === 'fixed'
  const fixing = f.status === 'fixing'
  const dismissable = f.status === 'open'
  // Watched the fix land (not opened on one already fixed): the check and the note arrive.
  const sawFix = useRef(!fixed).current && fixed
  // Failed while you watched: the reason unfolds, like the fix note does.
  const hadError = useRef(!!f.fixError).current
  const detail = variant === 'detail'
  // A fix often replaces the element (an h3 becomes an h2): that's not news once it's fixed.
  const gone = f.status !== 'fixed' && elementGone(f)
  return (
    // A pasted link or a long class name breaks anywhere rather than running off the edge.
    <div ref={card} data-card style={{ display: 'flex', flexDirection: 'column', height: detail ? '100%' : undefined, overflowWrap: 'anywhere' }}>
      <div style={detail ? { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column', padding: '0 20px 12px 16px', // Arrow keys swap the detail outright; a click fades it in briefly.
          animation: via.key ? undefined : `ov-section-in 100ms ${EASE_OUT} both` } : { display: 'flex', flexDirection: 'column' }}>
      {/* Header: source left, selector right (the title already names the rule).
          The detail pane is narrower, so the selector drops to its own line. */}
      <div style={{ display: 'flex', alignItems: detail ? 'flex-start' : 'center', justifyContent: 'space-between', gap: detail ? SP.line : SP.item, marginBottom: SP.part, flexDirection: detail ? 'column' : 'row' }}>
        <span style={{ ...T.meta, color: C.text2, display: 'flex', minWidth: 0 }}>
          {/* The source washes from its finding's hue, in place of a dot. */}
          <span title={f.sourceName} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...wash(fixed ? C.green : color, C.text2) }}>
            {f.sourceName}
          </span>
        </span>
        <MidEllipsis text={f.label} style={{ ...T.meta, color: C.text3, maxWidth: detail ? '100%' : 130, paddingLeft: detail ? 12 : 0 }} />
      </div>
      <p style={{ margin: 0, ...T.body }}>{f.message}</p>
      {f.detail && <p style={{ margin: `${SP.line}px 0 0`, ...T.meta, color: C.text2 }}>{f.detail}</p>}
      {f.before !== undefined || f.after ? (
        <div style={{ ...T.control, lineHeight: '18px', padding: '6px 8px', background: C.hover, borderRadius: 8, color: C.text2, marginTop: SP.part }}>
          {f.before && <span style={{ textDecorationLine: 'line-through' }}>{f.before}</span>}
          {f.before && ' → '}
          <span style={{ color: C.text }}>{f.after}</span>
        </div>
      ) : null}
      {ext && <ext.Card f={f} />}
      {detail && f.file && (
        <span style={{ ...T.meta, color: C.text3, marginTop: SP.part }}>
          {f.file}
          {!gone && (
            <>
              {' '}·{' '}
              <button style={{ ...T.meta, ...LINK }} onClick={() => scrollToFinding(f.id)}>
                Show on page
              </button>
            </>
          )}
        </span>
      )}
      {f.age && <span style={{ ...T.meta, color: C.text3, marginTop: SP.part }}>From a run {f.age}</span>}
      {/* Only when it matters: found at a width whose layout isn't the one on screen now. */}
      {f.width && !sameLayout(f.width, windowWidth()) && <span style={{ ...T.meta, color: C.text3, marginTop: SP.part }}>{widthLine(f.width)}</span>}
      {/* Facts about the finding itself, as status lines: same edge, same mark. */}
      {gone && (
        <span style={{ ...T.meta, color: C.text2, marginTop: SP.part }}>
          <Status color={C.icon} ink={C.text2}>{f.label} isn’t on the page any more</Status>
        </span>
      )}
      {detail && f.fixError && <FixError f={f} />}
      {detail && fixed && f.fixNote && <FixNote f={f} unfold={sawFix} />}

      {threadOpen && (
        <Fold arriving={unfold} glide={GLIDE}>
        {/* Padding, not margin, above the rule: a margin would slip out of the fold's height. */}
        <div style={{ paddingTop: SP.block }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: SP.item, paddingTop: SP.block, borderTop: `1px solid ${C.hairline}` }}>
          {/* In the popup the messages scroll inside it, so the reply field and
              Send never fall below the window or behind the notch. */}
          {/* A message or the typing bubble arriving glides the card to its new height instead of jumping. */}
          <Settle on={`${f.thread.length}|${typing}`} glide={GLIDE}>
          <ThreadBox on={!detail} newest={`${f.thread.length}|${typing}`}>
          {f.thread.map((m, i) => (
            // 28px for one line, rounded like the field and buttons under it.
            <div key={i} style={{ ...BUBBLE, alignSelf: m.from === 'you' ? 'flex-end' : 'flex-start', background: m.from === 'you' ? C.primary : C.fill, color: m.from === 'you' ? C.onPrimary : C.text, animation: i >= firstLen && !grown.current.has(i) ? `ov-row-in 180ms ${EASE_OUT} ${GLIDE.reveal}ms both` : undefined }}>
              {grown.current.has(i) ? <Grow><span style={{ animation: `ov-section-in 180ms ${EASE_OUT} ${GLIDE.reveal}ms both` }}>{m.text}</span></Grow> : m.text}
            </div>
          ))}
          {typing && <Typing />}
          </ThreadBox>
          </Settle>
          {!s.agent && <span style={{ ...T.meta, color: C.text3 }}>Replies send once an agent connects.</span>}
          {f.replyFailed && lastYours && (
            <span style={{ ...T.meta, color: C.text2 }}>
              <Status color={C.red} ink={C.text2}>Couldn’t reach your agent</Status> ·{' '}
              <button style={{ ...T.meta, ...LINK }} onClick={() => reply(f.id, lastYours.text, true)}>
                Send again
              </button>
            </span>
          )}
          {/* Your agent answers when it next checks Overlay: say so, rather than show dots for nothing. */}
          {s.agent && f.replySent && s.typingId !== f.id && (
            <Fold arriving={!sentAtStart}>
              <span style={{ ...T.meta, display: 'block', color: C.text3 }}>Sent. Your agent answers when you ask it to check Balloon.</span>
            </Fold>
          )}
          {(!own || own.placeholder) && <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            style={{ position: 'relative', display: 'flex' }}
          >
            <textarea
              ref={input}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter starts a line. Not while an input method is still composing.
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  if (draft) setDraft('')
                  else {
                    setThreadOpen(false)
                    setRefocus(true)
                  }
                }
              }}
              placeholder={own?.placeholder ?? 'Message your agent…'}
              aria-label="Reply"
              style={{ flex: 1, minWidth: 0, height: 28, margin: 0, borderRadius: R.chip, background: C.fill, border: 0, padding: '5px 32px 5px 12px', resize: 'none', overflowWrap: 'anywhere', ...T.control, lineHeight: '18px', outline: 'none' }}
            />
            {/* Inside the field, level with its last line: 4px in, so its circle follows the
                field's corner. Not filled: Fix stays the one filled button on the card. */}
            <span style={{ position: 'absolute', right: 4, bottom: 4, display: 'flex' }}>
              <Btn kind="secondary" hit submit disabled={!draft.trim()} label="Send" title="Send" style={{ width: 20, height: 20, padding: 0, borderRadius: 10, justifyContent: 'center' }}>
                {I.check(12)}
              </Btn>
            </span>
          </form>}
        </div>
        </div>
        </Fold>
      )}

      </div>
      {notice}
      {/* Detail: the pane's own footer, level with the list's. Only Fix is filled. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: '0 0 auto', ...(detail ? { borderTop: `1px solid ${C.hairline}`, padding: '10px 12px 10px 16px', minHeight: 49 } : { marginTop: SP.block }) }}>
        {/* Only while there's something to decide: once a fix is on its way or has landed,
            there's nothing to dismiss, so it fades out and the other actions stay put. */}
        <span
          aria-hidden={!dismissable || undefined}
          style={{ display: 'flex', opacity: dismissable ? 1 : 0, visibility: dismissable ? 'visible' : 'hidden', transition: `opacity ${120 * SLOW}ms ${EASE_OUT}, visibility 0s linear ${dismissable ? 0 : 120 * SLOW}ms` }}
        >
          <Btn
            kind="quiet"
            // Pull the quiet button's padding out so its label sits on the text edge.
            style={{ marginLeft: -4 }}
            disabled={!dismissable}
            onClick={() => {
              d({ type: 'dismiss', id: f.id })
              onDone?.()
            }}
          >
            Dismiss
          </Btn>
        </span>
        <div style={{ display: 'flex', gap: SP.block, marginLeft: 'auto' }}>
          {/* Once it's fixed there's no prompt left to copy: Reply, to talk about the fix. */}
          {offer && !threadOpen && !fixed ? (
            <Btn kind="quiet" onClick={() => onFix(null, true)}>
              <Hold>{copied ? (copied === 'ok' ? 'Copied' : 'Copy failed') : 'Copy prompt'}</Hold>
            </Btn>
          ) : (
            !threadOpen && (!own || own.placeholder) && <Btn kind="quiet" onClick={openThread}>Reply</Btn>
          )}
          <Btn kind={fixed || (!s.agent && s.open) ? 'secondary' : 'primary'} onClick={onFix} disabled={own ? own.disabled : fixing || fixed || connecting}
            style={{ justifyContent: 'center', opacity: fixed || fixing || connecting ? 1 : undefined, color: fixed ? C.text2 : undefined }}>
            {/* As wide as what it says: it slides to each new width, and Reply moves with it. */}
            <Hold quick hue={fixed && !own ? C.green : undefined}>
              {own ? own.label : fixed ? 'Fixed' : offer ? (connecting ? 'Connecting…' : 'Connect to fix') : fixing ? (f.queued ? 'Waiting for your agent…' : 'Fixing…') : copied ? (copied === 'ok' ? 'Copied' : 'Copy failed') : s.agent ? (f.fixError ? 'Try again' : 'Fix') : 'Copy prompt'}
            </Hold>
          </Btn>
        </div>
      </div>
      {/* In the popup the reason lands under the actions: the card grows down
          and the buttons you were about to press stay where they were. */}
      {!detail && offer && s.agentError && (
        <Fold arriving>
          <span style={{ ...T.meta, display: 'block', color: C.text2, paddingTop: SP.part }}>
            <Status color={C.red} ink={C.text2}>Couldn’t connect</Status> ·{' '}
            <button
              style={{ ...T.meta, ...LINK }}
              onClick={() => {
                d({ type: 'popup', id: null })
                d({ type: 'open', section: 'settings', sub: { kind: 'setup' } })
              }}
            >
              Set up your agent
            </button>
          </span>
        </Fold>
      )}
      {!detail && f.fixError && (
        <Fold arriving={!hadError}>
          <FixError f={f} folded />
        </Fold>
      )}
      {!detail && fixed && f.fixNote && <FixNote f={f} unfold={sawFix} />}
    </div>
  )
}

function FixError({ f, folded }: { f: Finding; folded?: boolean }) {
  // In a fold the gap is padding, so it's inside the height that unfolds.
  return (
    <span style={{ ...T.meta, color: C.text2, ...(folded ? { display: 'block', paddingTop: SP.part } : { marginTop: SP.part }) }}>
      <Status color={C.red} ink={C.text2}>{useExt()?.words.failed ?? 'Couldn’t fix'}: {f.fixError}</Status>
    </span>
  )
}

/** What the agent says it changed: "Fixed" you can check. */
function FixNote({ f, unfold }: { f: Finding; unfold: boolean }) {
  // Unfolds under the actions (200ms) when you watched the fix land.
  return (
    <Fold arriving={unfold} glide={GLIDE}>
      <span style={{ ...T.meta, display: 'block', color: C.text2, paddingTop: SP.part }}>
        <Status color={C.green} ink={C.text2}>{f.fixNote}</Status>
      </span>
    </Fold>
  )
}

/**
 * The popup's messages. The popup is at most the window less 80px (its 16px
 * padding, and 48px clear of the edges and the notch); the messages get what
 * the rest of the card leaves and scroll inside it, newest in view.
 */
function ThreadBox({ on, newest, children }: { on: boolean; newest: string; children: React.ReactNode }) {
  const fade = useScrollFade()
  const [max, setMax] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (!on) return
    // Found from the box: the card's own ref isn't attached yet when this first runs.
    const root = fade.ref.current?.closest<HTMLElement>('[data-card]')
    const fit = () => {
      const box = fade.ref.current
      if (!root || !box) return
      // Everything but this box: doesn't depend on the cap, so no loop.
      const rest = root.offsetHeight - box.offsetHeight
      const m = Math.max(72, window.innerHeight - 80 - 32 - rest)
      setMax((x) => (x === m ? x : m))
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (root) ro.observe(root)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  // Newest in view. In the popup the box scrolls; in the panel the pane does,
  // and only for a message that arrives while you're there, never on opening.
  const seen = useRef(newest)
  useLayoutEffect(() => {
    const box = fade.ref.current
    if (!box) return
    if (on) box.scrollTop = box.scrollHeight
    else if (seen.current !== newest) box.lastElementChild?.scrollIntoView({ block: 'nearest' })
    seen.current = newest
  }, [on, newest]) // eslint-disable-line react-hooks/exhaustive-deps
  // A log: screen readers hear each new message (and the agent starting to reply).
  return (
    <div ref={fade.ref} role="log" aria-live="polite" aria-label="Messages" style={{ display: 'flex', flexDirection: 'column', gap: SP.item, ...(on ? { overflowY: 'auto', maxHeight: max, ...fade.style } : null) }}>
      {children}
    </div>
  )
}

/** A message bubble: one line is 28px, like the field and buttons under it. */
const BUBBLE = { maxWidth: '85%', padding: '5px 12px', borderRadius: R.chip, ...T.control, lineHeight: '18px' } as const

/**
 * The answer's words, opening from the typing bubble's one line to all of
 * theirs: what's under the thread glides down instead of jumping.
 */
function Grow({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const to = el.offsetHeight
    if (to <= 18) return
    el.style.height = '18px'
    el.style.overflow = 'hidden'
    void el.offsetHeight
    el.style.transition = `height ${GLIDE.ms}ms ${GLIDE.ease}`
    el.style.height = `${to}px`
    const done = () => {
      el.style.height = ''
      el.style.overflow = ''
      el.style.transition = ''
    }
    el.addEventListener('transitionend', done, { once: true })
    return () => el.removeEventListener('transitionend', done)
  }, [])
  return <span ref={ref} style={{ display: 'block' }}>{children}</span>
}

/** Three dots in the agent's bubble while its reply is on the way. */
function Typing() {
  return (
    // As tall as a one-line message (11 + 6 + 11), so its answer takes its place without a jump.
    <div role="status" aria-label="Your agent is replying" style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 4, padding: '11px 12px', borderRadius: R.chip, background: C.fill, animation: `ov-row-in 180ms ${EASE_OUT} ${GLIDE.reveal}ms both` }}>
      {[0, 1, 2].map((i) => (
        // Quicker, and uneven gaps (0, 90, 150ms): reads as busier, less mechanical.
        <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: C.text3, animation: `ov-breathe .9s ease-in-out ${[0, 0.09, 0.15][i]}s infinite` }} />
      ))}
    </div>
  )
}

export function agentReply(f: Finding, text: string) {
  if (/why|reason/i.test(text)) return `${f.message}${f.detail ? `: ${f.detail}` : ''}. Want me to fix it?`
  if (/ignore|intentional|keep/i.test(text)) return 'Understood. I’ll leave it and stop flagging this element.'
  return `Got it. I’ll take that into account on ${f.label}.`
}
