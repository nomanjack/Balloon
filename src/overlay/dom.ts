// Page DOM helpers: a stable selector for an element, and telling dev-tool
// chrome (Overlay's own, and its neighbours') apart from the page itself.

/** Escape an id for a CSS selector. React's `useId` ids (`:r0:`) are legal HTML but not raw CSS. */
function escapeId(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(id)
  return id.replace(/([^\w-])/g, '\\$1')
}

/**
 * A selector that resolves back to `el`: up through its parents, with
 * `nth-of-type` only where same-tag siblings need it, stopping at the first id.
 */
export function selectorFor(el: Element): string {
  if (el.id) return `#${escapeId(el.id)}`
  const path: string[] = []
  let cur: Element | null = el
  while (cur && cur !== document.documentElement) {
    const node: Element = cur
    if (node.id) {
      path.unshift(`#${escapeId(node.id)}`)
      break
    }
    const tag = node.tagName.toLowerCase()
    const parent: Element | null = node.parentElement
    if (!parent) {
      path.unshift(tag)
      break
    }
    const siblings = Array.from(parent.children).filter((s) => s.tagName === node.tagName)
    path.unshift(siblings.length === 1 ? tag : `${tag}:nth-of-type(${siblings.indexOf(node) + 1})`)
    cur = parent
  }
  return path.length ? path.join(' > ') : el.tagName.toLowerCase()
}

/** Dev-tool chrome that shares the screen: Overlay's own, Agentation, the Next dev overlay. */
const OVERLAY_SELECTOR = [
  '[data-overlay]',
  '[data-agentation-root]',
  '[data-feedback-toolbar]',
  '[data-annotation-marker]',
  '[data-annotation-popup]',
  'nextjs-portal',
  '[data-nextjs-toast]',
  '[data-nextjs-portal]',
  '[data-nextjs-dev-overlay]',
].join(', ')

/** Part of a dev tool, not the page: left out of the page outline, and its changes don't move pins. */
export function isOverlayNode(el: Element): boolean {
  return el.closest(OVERLAY_SELECTOR) !== null
}
