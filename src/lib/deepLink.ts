export interface DeepLink {
  view?: 'reviews'
  domain?: string
  group?: string
  step?: string
}

const KEYS = ['view', 'domain', 'group', 'step']

/** Lit ?view=reviews ou ?domain=…&group=…&step=… ; null si aucun paramètre utile. */
export function readDeepLink(search: string = window.location.search): DeepLink | null {
  const q = new URLSearchParams(search)
  if (q.get('view') === 'reviews') return { view: 'reviews' }
  const domain = q.get('domain')
  if (!domain) return null
  return { domain, group: q.get('group') ?? undefined, step: q.get('step') ?? undefined }
}

/** Retire nos paramètres de l'adresse (sans recharger ni ajouter d'entrée d'historique). */
export function clearDeepLink() {
  const url = new URL(window.location.href)
  KEYS.forEach(k => url.searchParams.delete(k))
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
}
