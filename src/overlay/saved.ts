// What's kept in the browser was saved under the old name. Moved once, so
// nobody loses their settings. Imported first, for its effect.
if (typeof window !== 'undefined')
  try {
    for (const k of ['prefs', 'met', 'skillsIndex', 'state-control']) {
      const old = localStorage.getItem(`overlay.${k}`)
      if (old === null) continue
      if (localStorage.getItem(`balloon.${k}`) === null) localStorage.setItem(`balloon.${k}`, old)
      localStorage.removeItem(`overlay.${k}`)
    }
  } catch {
    // No storage here: nothing was saved either.
  }
export {}
