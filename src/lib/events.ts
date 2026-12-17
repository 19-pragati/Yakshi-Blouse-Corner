// Tiny app-wide events so any section can open shared UI (e.g. the search overlay) without prop drilling.
export const openSearchEvent = (voice = false) => window.dispatchEvent(new CustomEvent('ybc:open-search', { detail: { voice } }))
