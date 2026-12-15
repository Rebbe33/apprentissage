import { useState, useMemo } from 'react'
import { Btn, ProgressBar } from '../ui'
import { useReviews } from '../../store/reviews'
import { buildQueue, isDue, todayStr, SESSION_SIZE, type Rating, type ReviewCard } from '../../lib/srs'
import type { Domain } from '../../types'

interface Props {
  domains: Domain[]
  onClose: () => void
}

const RATINGS: { rating: Rating; label: string; sub: string; color: string; bg: string }[] = [
  { rating: 'again', label: "J'ai oublié", sub: 'revient demain', color: 'var(--red)', bg: 'var(--red-light)' },
  { rating: 'hard', label: "J'ai hésité", sub: 'même rythme', color: 'var(--random)', bg: 'var(--random-light)' },
  { rating: 'easy', label: 'Facile', sub: 'plus espacé', color: 'var(--green)', bg: 'var(--green-light)' },
]

export function ReviewSession({ domains, onClose }: Props) {
  const { cards, rate } = useReviews()
  const today = todayStr()

  // La file est figée au début de la série (sinon les cartes bougent sous les doigts)
  const [queue, setQueue] = useState<ReviewCard[]>(() => buildQueue(cards, today))
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [tally, setTally] = useState<Record<Rating, number>>({ again: 0, hard: 0, easy: 0 })

  const current = queue[index]
  const finished = index >= queue.length
  const remaining = useMemo(() => cards.filter(c => isDue(c, today)).length, [cards, today])
  const domainOf = (id: string) => domains.find(d => d.id === id)

  const answer = (r: Rating) => {
    if (!current) return
    rate(current.id, r)
    setTally(t => ({ ...t, [r]: t[r] + 1 }))
    setRevealed(false)
    setIndex(i => i + 1)
  }

  const nextBatch = () => {
    setQueue(buildQueue(cards, today))
    setIndex(0)
    setRevealed(false)
    setTally({ again: 0, hard: 0, easy: 0 })
  }

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
      <Btn size="sm" onClick={onClose}>← Retour</Btn>
      <h1 style={{ fontFamily: 'Lora, serif', fontSize: 20, fontWeight: 600, color: 'var(--text)', flex: 1 }}>
        Révision du jour
      </h1>
    </div>
  )

  // ── Rien à réviser ─────────────────────────────────────────────
  if (queue.length === 0) {
    return (
      <Shell>
        {header}
        <Center>
          <div style={{ fontSize: 44 }}>🌿</div>
          <div style={{ fontFamily: 'Lora, serif', fontSize: 20, fontWeight: 600, color: 'var(--text2)' }}>Rien à réviser aujourd'hui</div>
          <p style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.7, maxWidth: 300 }}>
            Les prochaines cartes reviendront automatiquement quand elles seront dues.
          </p>
        </Center>
      </Shell>
    )
  }

  // ── Série terminée ─────────────────────────────────────────────
  if (finished) {
    return (
      <Shell>
        {header}
        <Center>
          <div style={{ fontSize: 44 }}>🎉</div>
          <div style={{ fontFamily: 'Lora, serif', fontSize: 22, fontWeight: 600, color: 'var(--text)' }}>
            {queue.length} carte{queue.length > 1 ? 's' : ''} révisée{queue.length > 1 ? 's' : ''} !
          </div>
          <div style={{ display: 'flex', gap: 18, fontSize: 13, color: 'var(--text2)' }}>
            <span style={{ color: 'var(--green)' }}>✓ {tally.easy} facile{tally.easy > 1 ? 's' : ''}</span>
            <span style={{ color: 'var(--random)' }}>~ {tally.hard} hésité{tally.hard > 1 ? 's' : ''}</span>
            <span style={{ color: 'var(--red)' }}>✗ {tally.again} oublié{tally.again > 1 ? 's' : ''}</span>
          </div>
          {tally.again > 0 && (
            <p style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.6, maxWidth: 300 }}>
              Les cartes oubliées reviennent demain.
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            {remaining > 0 && <Btn variant="primary" onClick={nextBatch}>Continuer ({remaining} restante{remaining > 1 ? 's' : ''})</Btn>}
            <Btn onClick={onClose}>Terminer</Btn>
          </div>
        </Center>
      </Shell>
    )
  }

  // ── Carte en cours ─────────────────────────────────────────────
  const dom = domainOf(current.domain_id)
  const color = dom?.color ?? 'var(--accent)'
  const pct = Math.round((index / queue.length) * 100)

  return (
    <Shell>
      {header}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>
          <span>Carte {index + 1} sur {queue.length}</span>
          {remaining > SESSION_SIZE && <span>{remaining} dues au total</span>}
        </div>
        <ProgressBar pct={pct} color={color}/>
      </div>

      <div style={{
        background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16,
        padding: '22px 20px', boxShadow: '0 1px 3px rgba(44,40,32,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <span style={{ fontSize: 12, color: 'var(--text2)' }}>{dom?.icon} {dom?.name ?? 'Domaine'}</span>
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>· {current.step_name}</span>
          {current.type === 'pratique' && (
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
              🛠 À pratiquer
            </span>
          )}
        </div>

        <div style={{ fontFamily: 'Lora, serif', fontSize: 19, lineHeight: 1.5, color: 'var(--text)', fontWeight: 500 }}>
          {current.question}
        </div>

        {revealed && (
          <div style={{
            marginTop: 18, padding: '14px 16px', borderRadius: 10, fontSize: 14, lineHeight: 1.65,
            background: 'var(--bg2)', borderLeft: `3px solid ${color}`, color: 'var(--text)', whiteSpace: 'pre-wrap',
          }}>
            {current.answer}
          </div>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        {!revealed ? (
          <>
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', marginBottom: 10 }}>
              Essaie de répondre de tête (ou de le faire), puis révèle.
            </p>
            <button onClick={() => setRevealed(true)} style={{
              width: '100%', padding: '14px 0', borderRadius: 12, fontSize: 15, fontWeight: 600, cursor: 'pointer',
              background: color, color: '#fff', border: 'none', fontFamily: 'DM Sans, sans-serif',
            }}>Voir la réponse</button>
          </>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {RATINGS.map(r => (
              <button key={r.rating} onClick={() => answer(r.rating)} style={{
                padding: '12px 6px', borderRadius: 12, cursor: 'pointer', background: r.bg,
                border: `1px solid ${r.color}`, color: r.color, fontFamily: 'DM Sans, sans-serif',
              }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{r.label}</div>
                <div style={{ fontSize: 10, opacity: .75, marginTop: 2 }}>{r.sub}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px 40px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto' }}>{children}</div>
    </div>
  )
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12, padding: '48px 8px' }}>
      {children}
    </div>
  )
}
