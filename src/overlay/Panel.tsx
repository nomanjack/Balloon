'use client'
import { Component, createRef, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useOv, unseenCount, type Section } from './store'
import { C, DRAWER, EASE_OUT, FRAME, EIO, M, N, NOTCH_H, PANEL_GAP, PANEL_W, PRESS, R, RAIL_W, SLOW, SP, T, TAB, TIP_SHADOW, Z, canExpand, fit, reduced } from './tokens'
import { I, enterLeave, forgetPages, input, tween } from './ui'
import { ConfirmSection, FindingsSection, RegistrySection, SettingsSection, SetupSection, ShortcutsSection, SkillDetail, SkillsSection, RegistryDetail } from './sections'
import { ovQuery } from './host'

/** Why the height changed: a new page, a size change, or the page's own content. */
type Move = 'page' | 'size' | 'grow' | 'follow'
/**
 * A size change: 300ms on the drawer curve (the panel's own open), for width,
 * left and height. It moves on the first frame, so the housing and the
 * content's cross-fade change together; an ease-in-out sat still for ~100ms
 * while the new layout had already appeared in the old-size housing.
 */
const SIZE_T = `300ms ${DRAWER}`
/** The panel's least height: three quarters of the compact cap (420). */
const MIN_H = 320

/** The housing's transitions: its width and left edge on a size change, and its height. */
const houseTransition = (heightT: string) => `width ${SIZE_T}, left ${SIZE_T}, ${heightT}`

export function Panel() {
  const { s } = useOv()
  const expanded = s.size === 'expanded'
  const width = fit(expanded ? PANEL_W.expanded : PANEL_W.compact)
  // The floating panel's height follows the current page (the Rover housing):
  // only the incoming page is measured, the height tweens to it, and pages sit
  // anchored at the bottom so the outgoing one never moves while the top edge
  // uncovers or covers it. Caps are unchanged: long pages scroll inside.
  const cap = expanded ? 460 : 420
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight))
  useEffect(() => {
    const on = () => setVh(window.innerHeight)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const limit = Math.floor(Math.min(cap, vh * 0.6))
  // Never shorter than this, so a short page (an empty search, a confirm)
  // doesn't look cramped. Short windows still win: never taller than the limit.
  const minH = Math.min(MIN_H, limit)
  const [contentH, setContentH] = useState(0)
  const [railH, setRailH] = useState(0)
  const [curve, setCurve] = useState<Move>('page')
  const placed = useRef(false)
  // Grows, never shrinks, while open: going to a shorter page (or a row
  // leaving) keeps the height, so the top edge doesn't bob from tab to tab.
  // It starts over each time the panel opens.
  const floor = useRef(0)
  const houseRef = useRef<HTMLDivElement>(null)
  // Read by onHeight between renders.
  const live = useRef({ maxH: 0, minH: 0, railH: 0, open: false })
  const follow = useRef<{ h: number; raf: number } | null>(null)
  const onHeight = useCallback((hh: number, how: Move) => {
    // A row or folder folding changes the page's height every frame. The
    // housing follows it by writing its height straight to the element, and
    // the panel renders once, when the fold ends: a render a frame (the rail,
    // the page frame) would blow the budget.
    const house = houseRef.current
    if (how === 'follow' && tween.n > 0 && house && placed.current) {
      const { maxH: cap, minH: least, railH: rh, open } = live.current
      const h = Math.min(cap, Math.max(hh, rh, least, floor.current))
      if (open) floor.current = h
      // The page keeps to the same floor, or its header would dip when a row folds out.
      house.style.setProperty('--ov-floor', `${floor.current}px`)
      house.style.transition = houseTransition('height 0s')
      house.style.height = `${h}px`
      const f = follow.current ?? (follow.current = { h: hh, raf: 0 })
      f.h = hh
      const commit = () => {
        f.raf = 0
        if (tween.n > 0) return void (f.raf = requestAnimationFrame(commit))
        follow.current = null
        setCurve('follow')
        setContentH(f.h)
      }
      if (!f.raf) f.raf = requestAnimationFrame(commit)
      return
    }
    if (follow.current) {
      cancelAnimationFrame(follow.current.raf)
      follow.current = null
    }
    setCurve(how)
    setContentH(hh)
  }, [])
  // Mounted from opening until the close has finished playing.
  const [mounted, setMounted] = useState(s.open)
  // Held through the close, so the panel doesn't shrink while it fades out.
  if (!s.open && !mounted) floor.current = 0
  // Findings landing one by one don't grow the panel: from a run's start it
  // keeps the height it had, and the list scrolls inside, until you leave the
  // tab, close it or make it bigger. It's held once the tab has its own height.
  const onFindings = s.open && s.section === 'findings' && !s.sub && !expanded
  const [atRest, setAtRest] = useState(false)
  useEffect(() => {
    if (!onFindings) return setAtRest(false)
    const t = setTimeout(() => setAtRest(true), 400 * SLOW)
    return () => clearTimeout(t)
  }, [onFindings])
  const held = useRef(false)
  held.current = onFindings && atRest && (held.current || !!s.run)
  const maxH = held.current ? Math.min(limit, Math.max(minH, floor.current)) : limit
  const height = Math.min(maxH, Math.max(contentH, railH, minH, floor.current))
  if (s.open) floor.current = height
  live.current = { maxH, minH, railH, open: s.open }
  // A new page: the spring. A size change: 300ms on DRAWER, with the width.
  // The page's own content growing (a notice, a row): 250ms ease-in-out.
  const heightT = !placed.current || curve === 'follow' ? 'height 0s' : curve === 'size' ? `height ${SIZE_T}` : curve === 'grow' ? `height ${M.resize}` : `height ${M.pageH}`

  const [closing, setClosing] = useState(false)
  useEffect(() => {
    if (s.open) {
      setMounted(true)
      setClosing(false)
    } else if (mounted) setClosing(true)
  }, [s.open]) // eslint-disable-line react-hooks/exhaustive-deps

  // The first height after mounting is placed, not tweened: forget the last
  // page's height on unmount, and only allow tweens once the new page has
  // been measured and painted.
  useEffect(() => {
    if (!mounted) {
      placed.current = false
      setContentH(0)
      forgetPages()
      return
    }
    if (contentH > 0 && !placed.current) {
      const id = requestAnimationFrame(() => requestAnimationFrame(() => (placed.current = true)))
      return () => cancelAnimationFrame(id)
    }
  }, [mounted, contentH > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Open: the housing grows from 97% at its bottom edge (out of the notch) on
  // the iOS drawer curve, 300ms. Close: faster, 180ms on the ease-out. Driven
  // by Web Animations so an interruption (reopening halfway through a close)
  // carries on from what's on screen instead of starting over. Reduce Motion:
  // a 150ms fade.
  const motion = useRef<Animation[]>([])
  useLayoutEffect(() => {
    const house = houseRef.current
    if (!mounted || !house) return
    const prev = motion.current
    const hs = prev.length ? getComputedStyle(house) : null
    const cur = hs ? { opacity: hs.opacity, transform: hs.transform } : null
    prev.forEach((a) => a.cancel())
    const open = !closing
    // Opened or closed from the keyboard: no motion, it's just there (or gone).
    if (input.key) {
      motion.current = []
      if (!open) {
        setMounted(false)
        setClosing(false)
      }
      return
    }
    const rm = reduced()
    const small = rm ? 'none' : 'scale(.97)'
    const fade = house.animate(
      [{ opacity: cur?.opacity ?? (open ? 0 : 1), transform: cur?.transform ?? (open ? small : 'none') }, { opacity: open ? 1 : 0, transform: open ? 'none' : small }],
      { duration: (rm ? 150 : open ? M.panelInMs : M.panelOutMs) * SLOW, easing: open && !rm ? DRAWER : EASE_OUT, fill: open ? 'none' : 'forwards' },
    )
    motion.current = [fade]
    if (!open)
      fade.finished.then(
        () => {
          motion.current = []
          setMounted(false)
          setClosing(false)
        },
        () => {}, // cancelled: reopened mid-close
      )
  }, [mounted, closing]) // eslint-disable-line react-hooks/exhaustive-deps

  // The page behind never scrolls from a wheel over the panel: a list scrolls
  // until its edge, then the wheel stops (no scroll chaining). Anything that
  // can't scroll (header, search field, a short list) swallows the wheel too.
  useEffect(() => {
    const house = houseRef.current
    if (!mounted || !house) return
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return // pinch-zoom stays the browser's
      const dy = e.deltaY
      const dx = e.deltaX
      for (const node of e.composedPath()) {
        if (node === house) break
        if (!(node instanceof HTMLElement)) continue
        const cs = getComputedStyle(node)
        if (Math.abs(dy) >= Math.abs(dx)) {
          if (!/auto|scroll/.test(cs.overflowY) || node.scrollHeight <= node.clientHeight) continue
          if ((dy < 0 && node.scrollTop > 0) || (dy > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1)) return
        } else {
          if (!/auto|scroll/.test(cs.overflowX) || node.scrollWidth <= node.clientWidth) continue
          if ((dx < 0 && node.scrollLeft > 0) || (dx > 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 1)) return
        }
      }
      e.preventDefault()
    }
    house.addEventListener('wheel', onWheel, { passive: false })
    return () => house.removeEventListener('wheel', onWheel)
  }, [mounted])

  if (!mounted) return null
  const houseW = width
  return (
    <div
      ref={houseRef}
      data-overlay="panel"
      role="dialog"
      aria-modal={false}
      aria-label="Balloon panel"
      style={{
        position: 'fixed',
        zIndex: Z + 1,
        bottom: NOTCH_H + PANEL_GAP,
        left: `calc(50% - ${houseW / 2}px)`,
        height: height || maxH,
        width: houseW,
        background: C.panel,
        color: C.text,
        borderRadius: R.panel,
        boxShadow: C.shadow,
        overflow: 'hidden',
        transformOrigin: 'bottom center',
        pointerEvents: closing ? 'none' : undefined,
        transition: houseTransition(heightT),
        ...T.body,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          // Pinned to the housing's left edge at the new size: the rail rides
          // that edge as it eases, and the housing's right edge uncovers or
          // covers the rest. Nothing inside reflows mid-morph.
          left: 0,
          width,
          display: 'flex',
        }}
      >
        <Rail onHeight={setRailH} />
        {/* Clipped on the rail side only: a page pushing across never slides over
            the rail, and the old, wider layout fading out of a size change isn't
            cut at the new width (the housing's edge clips it as it goes). */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative', clipPath: 'inset(-100vh -100vw -100vh 0)' }}>
          {/* Every page fills the held height: header at the top, footer at the bottom. */}
          <Content maxH={maxH} minH={Math.min(Math.max(railH, minH, floor.current), maxH)} onHeight={onHeight} />
        </div>
      </div>
    </div>
  )
}

/**
 * Section content with a real cross-fade: the outgoing section stays on top
 * for one fade (120ms) while the new one fades in. When the panel changes
 * size, the new layout waits for the width morph to settle so nothing
 * reflows mid-motion.
 */
// Memoised: the housing redraws while it follows a fold's height, the pages don't.
const Content = memo(function Content({ maxH, minH, onHeight }: { maxH: number; minH: number; onHeight: (h: number, how: Move) => void }) {
  const { s } = useOv()
  const key = `${s.size}|${s.section}:${s.sub ? JSON.stringify(s.sub) : ''}`
  // One element per page: when the panel re-measures (new caps after a size
  // change), Content redraws but the page under it doesn't.
  const body = useMemo(() => {
    if (s.sub?.kind === 'confirm') return <ConfirmSection ask={s.sub.ask} />
    if (s.sub?.kind === 'skill') return <SkillDetail id={s.sub.id} />
    if (s.sub?.kind === 'registry') return <RegistryDetail k={s.sub.skill} />
    if (s.sub?.kind === 'shortcuts') return <ShortcutsSection />
    if (s.sub?.kind === 'setup') return <SetupSection />
    if (s.section === 'findings') return <FindingsSection />
    if (s.section === 'skills') return <SkillsSection />
    if (s.section === 'registry') return <RegistrySection />
    return <SettingsSection />
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Page motion. A drill-in (skill, shortcuts, confirm) brings the new page in
  // from a little to the right (12%) through 2px of blur, 280ms on the ease-out,
  // and back reverses it, while the old page drifts 8% the other way and fades
  // in 200ms. Short distances: a whole panel's width on an ease-out crosses most
  // of the way in the first frames and reads as a jump. Switching sections cross-fades:
  // the old page fades out as the new one fades in, 120ms each through 2px of blur, so
  // the panel is never empty for a frame. A size change cross-fades
  // the two layouts through 2px of blur (out 120ms, in 200ms) while the
  // housing eases to its new size. From the keyboard, nothing animates.
  // The outgoing page is a frozen DOM copy (PageSwap), not a second render: a
  // live one would lose its search, scroll and open folders while fading.
  const depth = !s.sub ? 0 : s.sub.kind === 'confirm' && s.sub.from.sub ? 2 : 1
  const committed = useRef({ key, depth, section: s.section as string })
  const move = useRef({ dir: 0, resized: false })
  if (committed.current.key !== key) {
    const old = committed.current
    const resized = old.key.split('|')[0] !== key.split('|')[0]
    // push: deeper, or a cross-link that lands on a detail; back: shallower in the same section.
    move.current = { resized, dir: resized ? 0 : depth > old.depth ? 1 : depth < old.depth && old.section === s.section ? -1 : 0 }
  }
  const { dir, resized } = move.current
  // A keyboard move swaps the page outright.
  const changed = committed.current.key !== key
  const instant = useRef(false)
  if (changed) instant.current = input.key
  useLayoutEffect(() => {
    committed.current = { key, depth, section: s.section }
  })

  // Measure the incoming page only, at its natural height (capped, so long pages scroll).
  const pageRef = useRef<HTMLDivElement>(null)
  const resizedRef = useRef(false)
  resizedRef.current = resized
  useLayoutEffect(() => {
    const el = pageRef.current
    if (!el) return
    // When the page's own content grows or shrinks (a row, a notice, an open
    // folder), the page runs the housing's height morph too. Otherwise its
    // header would jump to the new height while the housing was still on its way.
    let last = 0
    let glide: Animation | null = null
    const measure = () => {
      if (glide) return // mid-glide heights aren't the page's own; re-measured at the end
      const h = el.offsetHeight
      if (h === last) return
      const from = last
      last = h
      // A row or folder is folding its own height: the housing follows it frame by frame.
      if (from && tween.n > 0) return onHeight(h, 'follow')
      // From the keyboard the page swapped outright: the housing is there at once too.
      // A review frame holds its state still, however late a search answers.
      if (input.key || FRAME) return onHeight(h, 'follow')
      // The first height is the page's; later ones are its own content growing.
      onHeight(h, !from ? (resizedRef.current ? 'size' : 'page') : 'grow')
      if (!from || reduced()) return
      glide = el.animate(
        [
          { height: `${from}px`, minHeight: '0px', maxHeight: 'none' },
          { height: `${h}px`, minHeight: '0px', maxHeight: 'none' },
        ],
        { duration: M.resizeMs * SLOW, easing: EIO },
      )
      glide.onfinish = () => {
        glide = null
        measure()
      }
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
      glide?.cancel()
    }
  }, [key, onHeight])

  // Pages sit on the bottom edge at their own height.
  // A page shorter than the rail still fills the panel, so its header stays at the top.
  const place: React.CSSProperties = { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: maxH, minHeight: `min(${maxH}px, max(${minH}px, var(--ov-floor, 0px)))` }
  const mode: SwapMode = instant.current ? 'none' : dir ? 'push' : resized ? 'blur' : 'section'
  return (
    <PageSwap k={key} dir={dir} mode={mode} page={pageRef}>
      <div ref={pageRef} key={key} style={{ ...place, display: 'flex', flexDirection: 'column' }}>
        {body}
      </div>
    </PageSwap>
  )
})

type SwapMode = 'none' | 'push' | 'blur' | 'section'
type Look = { opacity: string; transform: string; filter: string }
const look = (el: Element): Look => {
  const cs = getComputedStyle(el)
  return { opacity: cs.opacity, transform: cs.transform, filter: cs.filter === 'none' ? 'blur(0px)' : cs.filter }
}
type Snap = { copy: HTMLElement | null; tops: number[]; h: number; w: number; was: Look; prev: { look: Look; running: boolean } | null }

/**
 * Copies the outgoing page just before React replaces it and plays both
 * pages. A class, because getSnapshotBeforeUpdate is the one hook that still
 * sees the old DOM. Everything starts from what's on screen, so a quick second
 * click (back straight after a push, a section mid-fade) carries on from where
 * things are instead of jumping to a first frame.
 */
class PageSwap extends Component<{ k: string; dir: number; mode: SwapMode; page: React.RefObject<HTMLDivElement | null>; children: React.ReactNode }> {
  host = createRef<HTMLDivElement>()
  lastDir = 0
  getSnapshotBeforeUpdate(prev: { k: string }): Snap | null {
    const el = this.props.page.current
    if (prev.k === this.props.k || !el) return null
    const { mode } = this.props
    const old = this.host.current?.lastElementChild
    const running = !!old?.getAnimations().some((a) => a.playState === 'running')
    const prevCopy = old ? { look: look(old), running } : null
    const was = look(el)
    if (mode === 'none') return { copy: null, tops: [], h: 0, w: 0, was, prev: prevCopy }
    const copy = el.cloneNode(true) as HTMLElement
    const tops = [...el.querySelectorAll('*')].map((e) => e.scrollTop)
    return { copy, tops, h: el.offsetHeight, w: el.offsetWidth, was, prev: prevCopy }
  }
  componentDidUpdate(_p: unknown, _s: unknown, snap: Snap | null) {
    const host = this.host.current
    const page = this.props.page.current
    if (!snap || !host || !page) return
    const { mode, dir } = this.props
    const rm = reduced()
    const T = (t: string) => (rm ? 'none' : t)
    const B = (b: string) => (rm ? 'blur(0px)' : b)
    // Back straight after a push (or the reverse): the page coming in is the
    // one still sliding out, so it turns round from where it is.
    const turn = mode === 'push' && snap.prev?.running && dir === -this.lastDir ? snap.prev.look : null
    // The keyboard swaps outright; otherwise earlier copies finish fading,
    // except one the incoming page has just taken over.
    if (mode === 'none') host.replaceChildren()
    else if (turn) host.lastElementChild?.remove()
    if (mode === 'push') this.lastDir = dir
    if (mode === 'none') return
    const { copy } = snap
    if (copy) {
      const all = [...copy.querySelectorAll<HTMLElement>('*')]
      // Entry animations inside would replay in a fresh copy.
      all.forEach((e) => {
        if (e.style?.animation) e.style.animation = 'none'
        e.removeAttribute('data-finding-row')
      })
      // Its own width too: a size change mustn't reflow the old layout as it goes.
      Object.assign(copy.style, { position: 'absolute', left: '0', right: 'auto', width: `${snap.w}px`, top: 'auto', bottom: '0', height: `${snap.h}px`, minHeight: '0', maxHeight: 'none' })
      host.appendChild(copy)
      all.forEach((e, i) => {
        if (snap.tops[i]) e.scrollTop = snap.tops[i]
      })
      const ms = (mode === 'push' ? (rm ? 150 : 200) : 120) * SLOW
      const to = mode === 'push' ? { opacity: '0', transform: T(`translateX(${-dir * 8}%)`), filter: B('blur(2px)') } : { opacity: '0', transform: snap.was.transform, filter: B('blur(2px)') }
      const a = copy.animate([snap.was, to], { duration: ms, easing: EASE_OUT, fill: 'forwards' })
      a.onfinish = () => copy.remove()
    }
    const ms = (mode === 'push' ? (rm ? 150 : 280) : mode === 'blur' ? (rm ? 150 : 200) : 120) * SLOW
    const rest = { opacity: '1', transform: 'none', filter: 'blur(0px)' }
    const start =
      turn ??
      (mode === 'push'
        ? { opacity: '0', transform: T(`translateX(${dir * 12}%)`), filter: B('blur(2px)') }
        : // A section mid-fade hands over at the opacity it had reached, so a quick run of clicks never dips.
          { opacity: mode === 'section' && Number(snap.was.opacity) < 1 ? snap.was.opacity : '0', transform: 'none', filter: B('blur(2px)') })
    page.animate([start, rest], { duration: ms, easing: EASE_OUT, fill: 'backwards' })
  }
  render() {
    return (
      <>
        {this.props.children}
        <div ref={this.host} aria-hidden inert style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      </>
    )
  }
}

const ITEMS: { id: Section; label: string; key: string; icon: () => React.ReactNode }[] = [
  { id: 'skills', label: 'Skills', key: '1', icon: () => I.skills() },
  { id: 'findings', label: 'Findings', key: '2', icon: () => I.findings() },
  { id: 'registry', label: 'skills.sh', key: '3', icon: () => I.registry() },
]

const Rail = memo(function Rail({ onHeight }: { onHeight: (h: number) => void }) {
  const { s, d } = useOv()
  const expanded = s.size === 'expanded'
  // True once the size has changed while the rail is up (not on the panel's first frame).
  const sizeSwapped = useRef(false)
  const firstSize = useRef(s.size)
  if (s.size !== firstSize.current) sizeSwapped.current = true
  const [tip, setTip] = useState<{ label: string; key: string; top: number } | null>(null)
  // Where the tip goes: outside the panel on the left when there's room
  // (it never covers what you're reading), else on the right; kept on screen.
  const tipRef = useRef<HTMLSpanElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number; side: 'left' | 'right' } | null>(null)
  useLayoutEffect(() => {
    const el = tipRef.current
    const rail = railRef.current
    if (!tip || !el || !rail) return
    const r = rail.getBoundingClientRect()
    const w = el.offsetWidth
    const h = el.offsetHeight
    const vw = document.documentElement.clientWidth
    const left = r.left - 8 - w
    const side = left >= 8 ? 'left' : 'right'
    const x = side === 'left' ? left : Math.min(r.right + 4, vw - 8 - w)
    const y = Math.min(window.innerHeight - 8 - h / 2, Math.max(8 + h / 2, r.top + tip.top))
    setPlace({ left: x, top: y, side })
  }, [tip?.label, tip?.top]) // eslint-disable-line react-hooks/exhaustive-deps
  const warm = useRef(false)
  const timer = useRef(0)
  const railRef = useRef<HTMLDivElement>(null)
  // Report the rail's natural height: the panel never gets shorter than its rail.
  useLayoutEffect(() => {
    const rail = railRef.current
    if (!rail) return
    const measure = () => {
      // Items wrapped in display: contents are flex items themselves.
      const flat = (els: Element[]): HTMLElement[] =>
        els.flatMap((e) => (getComputedStyle(e).display === 'contents' ? flat([...e.children]) : [e as HTMLElement]))
      const kids = flat([...rail.children])
      const cs = getComputedStyle(rail)
      const gap = parseFloat(cs.rowGap) || 0
      const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
      // The spacer grows with the panel, so it doesn't count.
      const sum = kids.reduce((a, k) => a + (k.dataset.spacer ? 0 : k.offsetHeight), 0)
      onHeight(Math.ceil(sum + gap * Math.max(0, kids.length - 1) + pad))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(rail)
    for (const k of rail.querySelectorAll(':scope > *, :scope > * > *')) ro.observe(k)
    return () => ro.disconnect()
  }, [expanded, onHeight]) // eslint-disable-line react-hooks/exhaustive-deps

  const hover = (label: string, key: string, el: HTMLElement) => {
    const top = el.offsetTop + el.offsetHeight / 2
    clearTimeout(timer.current)
    if (warm.current) setTip({ label, key, top })
    else
      timer.current = window.setTimeout(() => {
        warm.current = true
        setTip({ label, key, top })
      }, M.railTipDelay)
  }
  const leaveRail = () => {
    clearTimeout(timer.current)
    warm.current = false
    setTip(null)
  }

  const badge = s.section === 'findings' && !s.sub ? 0 : unseenCount(s)
  const run = s.run
  const progress = run ? (run.statuses.filter((x) => x === 'done' || x === 'failed').length + 0.5) / run.statuses.length : 0
  // Icon-only in every size: labels come from the hover tip, with their key.
  const width = RAIL_W

  const btn = (opts: { id: string; label: string; key: string; active: boolean; icon: React.ReactNode; onClick: () => void; extra?: React.ReactNode}) => (
    <button
      key={opts.id}
      data-rail
      data-glass={opts.active ? 'track' : undefined}
      aria-label={opts.label}
      aria-current={opts.active ? 'page' : undefined}
      onClick={opts.onClick}
      {...enterLeave<HTMLButtonElement>((e) => hover(opts.label, opts.key, e.currentTarget))}
      onFocus={(e) => hover(opts.label, opts.key, e.currentTarget)}
      onBlur={leaveRail}
      style={{
        position: 'relative',
        width: 36,
        height: 36,
        flex: '0 0 36px',
        // Fully round, like the glass buttons elsewhere.
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        padding: 0,
        justifyContent: 'center',
        // Only the active button is glass; it sits still, nothing slides between buttons.
        background: opts.active ? C.fill2 : 'transparent',
        color: opts.active ? C.text : C.text3,
        transition: `background .15s ease, color .15s ease, ${PRESS}`,
      }}
    >
      {/* The size button's icon is the one that changes: the new one comes in
          through 2px of blur (150ms) instead of snapping. Keyboard: at once. */}
      <span key={opts.id === 'size' ? opts.label : undefined} style={{ display: 'flex', flex: '0 0 16px', justifyContent: 'center', animation: opts.id === 'size' && sizeSwapped.current && !input.key ? `ov-blur-in ${150 * SLOW}ms ${EASE_OUT}` : undefined }}>{opts.icon}</span>
      {opts.extra}
    </button>
  )

  return (
    <div
      ref={railRef}
      {...enterLeave(undefined, leaveRail)}
      style={{
        width,
        flex: `0 0 ${width}px`,
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        // Divider as an inset shadow so it doesn't eat a pixel of the 52px rail.
        boxShadow: `inset -1px 0 0 ${C.hairline}`,
        position: 'relative',
        overflowY: 'visible',
        overflowX: 'hidden',
      }}
    >
      {ITEMS.map((it) => {
        const active = s.section === it.id
        const extra =
          it.id === 'findings' && badge > 0 ? (
            <span
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                minWidth: 14,
                height: 14,
                padding: '0 3px',
                borderRadius: 7,
                background: C.primary,
                color: C.onPrimary,
                fontSize: 9, // mark: count in the 14px badge
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 0 0 2px ${C.panel}`,
                ...TAB,
              }}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          ) : it.id === 'skills' ? (
            <>
              {run && (
                <svg width="36" height="36" viewBox="0 0 36 36" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
                  <circle cx="18" cy="18" r="16" fill="none" stroke={C.fill} strokeWidth="2" />
                  <circle
                    cx="18"
                    cy="18"
                    r="16"
                    fill="none"
                    stroke={C.text}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={100.5}
                    strokeDashoffset={100.5 * (1 - progress)}
                    transform="rotate(-90 18 18)"
                    style={{ transition: 'stroke-dashoffset 600ms linear' }}
                  />
                </svg>
              )}
              {!s.agent && <span style={{ position: 'absolute', top: 4, right: 4, width: 7, height: 7, borderRadius: '50%', background: C.orange, boxShadow: `0 0 0 2px ${C.panel}` }} />}
            </>
          ) : null
        return (
          <div key={it.id} style={{ display: 'contents' }}>
            {btn({ id: it.id, label: it.label, key: it.key, active, icon: it.icon(), onClick: () => d({ type: 'section', section: it.id }), extra})}
          </div>
        )
      })}
      <span data-spacer="1" style={{ flex: 1 }} />
      {canExpand() && btn({
        id: 'size',
        label: expanded ? 'Compact' : 'Expand',
        key: '',
        active: false,
        icon: expanded ? I.compact() : I.expand(),
        onClick: () => d({ type: 'size', size: expanded ? 'compact' : 'expanded' }),
      })}
      {btn({ id: 'settings', label: 'Settings', key: ',', active: s.section === 'settings', icon: I.settings(), onClick: () => d({ type: 'section', section: 'settings' }) })}

      {createPortal(
        <span
          ref={tipRef}
          role="tooltip"
          style={{
            position: 'fixed',
            pointerEvents: 'none',
            // Fades in; gone at once when you move off (it jumps offscreen).
            opacity: tip && place ? 1 : 0,
            transform: 'translateY(-50%)',
            transition: tip && place ? `opacity ${M.tooltip} ${EASE_OUT}` : 'none',
            ...(tip && place ? { left: place.left, top: place.top } : { left: -9999, top: 0 }),
            padding: '4px 8px',
            borderRadius: 8,
            background: C.notch,
            color: N.text,
            ...T.control,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            boxShadow: TIP_SHADOW,
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            zIndex: Z + 5,
          }}
        >
          {tip?.label}
          {tip?.key && <span style={{ color: N.text3, ...T.meta }}>{tip.key}</span>}
        </span>,
          // Rendered outside the panel: its filter/overflow would trap a fixed tooltip.
          ovQuery('[data-overlay-root]') ?? document.body,
        )}
    </div>
  )
})
