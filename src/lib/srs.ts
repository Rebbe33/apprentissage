// ─────────────────────────────────────────────────────────────────
// Répétition espacée (système de boîtes type Leitner) + import JSON
// + prompts à copier pour faire les cours avec Claude
// Fichier sans dépendance : toute la logique de révision est ici.
// ─────────────────────────────────────────────────────────────────

export type Rating = 'again' | 'hard' | 'easy'
export type CardType = 'rappel' | 'pratique'

export interface ReviewCard {
  id: string
  domain_id: string
  step_id: string
  step_name: string
  question: string
  answer: string
  type: CardType
  box: number            // 0 = nouvelle / oubliée … MAX_BOX = bien ancrée
  due_date: string       // 'YYYY-MM-DD' (date locale)
  last_reviewed: string | null
  reps: number
  lapses: number         // nombre de fois « j'ai oublié »
  created_at?: string
}

export interface NewCard {
  question: string
  answer: string
  type: CardType
}

// Intervalle (en jours) selon la boîte : 1 j, 3 j, 1 sem, 3 sem, 2 mois, 5 mois
export const INTERVALS = [1, 3, 7, 21, 60, 150]
export const MAX_BOX = INTERVALS.length - 1
export const SESSION_SIZE = 10

// ── Dates (locales, pour que « aujourd'hui » soit celui de l'utilisatrice) ──

export function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  // midi pour éviter tout souci de changement d'heure
  const dt = new Date(y, m - 1, d, 12, 0, 0)
  dt.setDate(dt.getDate() + n)
  return toDateStr(dt)
}

export function daysUntil(dateStr: string, today: string): number {
  const [y1, m1, d1] = today.split('-').map(Number)
  const [y2, m2, d2] = dateStr.split('-').map(Number)
  const a = Date.UTC(y1, m1 - 1, d1)
  const b = Date.UTC(y2, m2 - 1, d2)
  return Math.round((b - a) / 86400000)
}

// ── Planification ────────────────────────────────────────────────

export function isDue(card: Pick<ReviewCard, 'due_date'>, today: string): boolean {
  return card.due_date <= today
}

/** Calcule le nouvel état d'une carte après notation. Ne mute pas la carte. */
export function applyRating(card: ReviewCard, rating: Rating, today: string): ReviewCard {
  let box = card.box
  let due: string
  let lapses = card.lapses

  if (rating === 'again') {
    // Oublié : retour en boîte 0, ça revient demain
    box = 0
    due = addDays(today, INTERVALS[0])
    lapses += 1
  } else if (rating === 'hard') {
    // Hésité : on reste dans la même boîte, même intervalle
    due = addDays(today, INTERVALS[box])
  } else {
    // Facile : boîte suivante, intervalle plus long
    box = Math.min(MAX_BOX, box + 1)
    due = addDays(today, INTERVALS[box])
  }

  return {
    ...card,
    box,
    due_date: due,
    last_reviewed: new Date().toISOString(),
    reps: card.reps + 1,
    lapses,
  }
}

/** « J'ai oublié ce palier » : la carte repart de zéro et est due aujourd'hui. */
export function resetCard(card: ReviewCard, today: string): ReviewCard {
  return { ...card, box: 0, due_date: today, lapses: card.lapses + 1 }
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * File de la session : les cartes dues, les plus en retard d'abord,
 * mais mélangées à l'intérieur d'un même jour de retard (révision « mélangée »
 * entre domaines et paliers). Plafonnée pour rester courte (5-10 min).
 */
export function buildQueue(cards: ReviewCard[], today: string, size = SESSION_SIZE): ReviewCard[] {
  const due = cards.filter(c => isDue(c, today))
  const byDate = new Map<string, ReviewCard[]>()
  for (const c of due) {
    const list = byDate.get(c.due_date) ?? []
    list.push(c)
    byDate.set(c.due_date, list)
  }
  const ordered = [...byDate.keys()].sort().flatMap(d => shuffle(byDate.get(d)!))
  return ordered.slice(0, size)
}

// ── Import JSON ──────────────────────────────────────────────────

export interface ParseResult {
  cards: NewCard[]
  errors: string[]
}

const MAX_IMPORT = 40

function pick(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

/**
 * Accepte ce que Claude renvoie en pratique : du JSON seul, entouré de
 * ```json … ```, ou précédé d'une phrase. Accepte un tableau ou un objet
 * { "cartes": [...] }, et les clés reponse / réponse / answer.
 */
export function parseCards(raw: string): ParseResult {
  const errors: string[] = []
  let text = raw.trim()
  if (!text) return { cards: [], errors: ['Colle d\'abord le JSON généré par Claude.'] }

  // Retire les blocs de code markdown
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) text = fence[1].trim()

  // Isole le premier tableau ou objet JSON
  const firstBracket = text.search(/[[{]/)
  if (firstBracket === -1) return { cards: [], errors: ['Je ne trouve pas de JSON dans ce texte.'] }
  text = text.slice(firstBracket)
  const lastClose = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'))
  if (lastClose !== -1) text = text.slice(0, lastClose + 1)

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return {
      cards: [],
      errors: ['Le JSON est invalide (une virgule ou un guillemet doit manquer). Redemande à Claude de renvoyer le bloc complet.'],
    }
  }

  let list: unknown[] | null = null
  if (Array.isArray(data)) list = data
  else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    for (const k of ['cartes', 'cards', 'reviews', 'items']) {
      if (Array.isArray(obj[k])) { list = obj[k] as unknown[]; break }
    }
  }
  if (!list) return { cards: [], errors: ['Je attends une liste de cartes : [{ "question": …, "reponse": … }].'] }
  if (list.length === 0) return { cards: [], errors: ['La liste est vide.'] }

  const seen = new Set<string>()
  const cards: NewCard[] = []
  list.forEach((item, i) => {
    const n = i + 1
    if (!item || typeof item !== 'object') { errors.push(`Carte ${n} : format invalide, ignorée.`); return }
    const o = item as Record<string, unknown>
    const question = pick(o, ['question', 'q'])
    const answer = pick(o, ['reponse', 'réponse', 'answer', 'r'])
    if (!question) { errors.push(`Carte ${n} : il manque la question, ignorée.`); return }
    if (!answer) { errors.push(`Carte ${n} : il manque la réponse, ignorée.`); return }
    const key = question.toLowerCase()
    if (seen.has(key)) { errors.push(`Carte ${n} : doublon, ignorée.`); return }
    seen.add(key)
    const t = pick(o, ['type']).toLowerCase()
    const type: CardType = t.startsWith('prat') ? 'pratique' : 'rappel'
    cards.push({ question, answer, type })
  })

  if (cards.length > MAX_IMPORT) {
    errors.push(`${cards.length - MAX_IMPORT} cartes en trop (maximum ${MAX_IMPORT} par import), ignorées.`)
    cards.length = MAX_IMPORT
  }
  return { cards, errors }
}

// ── Prompts à copier-coller dans une conversation avec Claude ────

export interface PromptContext {
  domainName: string
  path: string[]            // chemin dans l'arborescence, sans le nom du palier
  stepName: string
  note: string
  existingQuestions: string[]
}

const JSON_RULES = `Quand je te dis « cartes » (ou à la toute fin du cours), réponds UNIQUEMENT par un bloc JSON de cartes de révision, sans texte autour :
[{"question": "...", "reponse": "...", "type": "rappel"}, {"question": "...", "reponse": "...", "type": "pratique"}]

Règles pour les cartes :
- 5 à 10 cartes, basées sur ce qu'on a réellement vu ensemble, sur mes erreurs et sur les points où j'ai hésité
- questions ouvertes (pas de QCM), réponses courtes et précises
- "rappel" = question de mémoire ; "pratique" = petit exercice de remise en pratique (utile pour les domaines manuels : cuisine, dessin, tatouage, guitare...)`

function header(ctx: PromptContext): string {
  const where = [ctx.domainName, ...ctx.path].join(' › ')
  let s = `Palier à travailler : « ${ctx.stepName} »\nDomaine : ${where}`
  if (ctx.note.trim()) s += `\nMes notes sur ce palier : ${ctx.note.trim()}`
  return s
}

function existing(ctx: PromptContext): string {
  if (ctx.existingQuestions.length === 0) return ''
  const list = ctx.existingQuestions.slice(0, 30).map(q => `- ${q}`).join('\n')
  return `\n\nJ'ai déjà ces cartes pour ce palier, ne les refais pas (apporte du nouveau) :\n${list}`
}

/** Pour un nouveau cours sur le palier. */
export function buildCoursePrompt(ctx: PromptContext): string {
  return `${header(ctx)}

Fais-moi un cours interactif sur ce palier : explique par petites étapes, pose-moi des questions, propose-moi des exercices pratiques et corrige mes erreurs. Tutoie-moi, en français.

${JSON_RULES}${existing(ctx)}`
}

/** Pour un palier déjà étudié il y a longtemps : révision express + génération des cartes. */
export function buildCatchupPrompt(ctx: PromptContext): string {
  return `${header(ctx)}

J'ai déjà étudié ce palier il y a un moment et j'en ai sûrement oublié une partie. Fais-moi une révision express (5 à 10 minutes) : pose-moi tes questions UNE par une, attends ma réponse avant de continuer, dis-moi ce que j'ai retenu et ce que j'ai oublié, et reviens sur mes points faibles. Tutoie-moi, en français.

${JSON_RULES}${existing(ctx)}`
}

/** Lien qui ouvre une NOUVELLE conversation Claude avec le prompt déjà dans la zone de saisie. */
export function claudeNewChatUrl(prompt: string): string {
  return 'https://claude.ai/new?q=' + encodeURIComponent(prompt)
}
