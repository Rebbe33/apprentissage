import { ProgressBar } from '../ui'
import { countDone } from '../../lib/tree'
import type { Domain } from '../../types'

interface Props {
  domains: Domain[]
  onSelect: (id: string) => void
  onAdd: () => void
  dueTotal?: number                       // cartes à réviser aujourd'hui
  cardTotal?: number                      // cartes existantes
  dueByDomain?: Record<string, number>
  onStartReview?: () => void
}

export function HomeScreen({ domains, onSelect, onAdd, dueTotal = 0, cardTotal = 0, dueByDomain = {}, onStartReview }: Props) {
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '32px 24px 48px' }}>
      {/* Header */}
      <div style={{ maxWidth: 800, margin: '0 auto 32px' }}>
        <h1 style={{
          fontFamily: 'Lora, serif', fontSize: 28, fontWeight: 600,
          color: 'var(--text)', marginBottom: 6,
        }}>
          Mes domaines
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', lineHeight: 1.6 }}>
          {domains.length === 0
            ? 'Commence par créer ton premier domaine d\'apprentissage.'
            : `${domains.length} domaine${domains.length > 1 ? 's' : ''} en cours — tape sur une carte pour y accéder.`
          }
        </p>
      </div>

      {/* Révision du jour */}
      {cardTotal > 0 && onStartReview && (
        <div style={{ maxWidth: 800, margin: '0 auto 24px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
            padding: '16px 18px', borderRadius: 14,
            background: dueTotal > 0 ? 'var(--accent-light)' : 'var(--surface)',
            border: `1px solid ${dueTotal > 0 ? 'var(--accent)' : 'var(--border)'}`,
          }}>
            <div style={{ fontSize: 26 }}>{dueTotal > 0 ? '🧠' : '✅'}</div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <div style={{ fontFamily: 'Lora, serif', fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>
                Révision du jour
              </div>
              <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>
                {dueTotal > 0
                  ? `${dueTotal} carte${dueTotal > 1 ? 's' : ''} à réviser · environ ${Math.max(2, Math.ceil(Math.min(dueTotal, 10) * 0.6))} min`
                  : "Rien à réviser aujourd'hui, bien joué !"}
              </div>
            </div>
            {dueTotal > 0 && (
              <button onClick={onStartReview} style={{
                padding: '9px 18px', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                background: 'var(--accent)', color: '#fff', border: 'none', fontFamily: 'DM Sans, sans-serif',
              }}>Commencer</button>
            )}
          </div>
        </div>
      )}

      {/* Grid */}
      <div style={{
        maxWidth: 800, margin: '0 auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
        gap: 16,
      }}>
        {domains.map(domain => (
          <DomainCard key={domain.id} domain={domain} due={dueByDomain[domain.id] ?? 0} onClick={() => onSelect(domain.id)}/>
        ))}

        {/* Add card */}
        <button onClick={onAdd} style={{
          borderRadius: 16, padding: '28px 20px',
          border: '2px dashed var(--border2)',
          background: 'transparent', cursor: 'pointer',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 10, transition: 'all .2s', minHeight: 180,
        }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'var(--accent)'
            e.currentTarget.style.background = 'var(--accent-light)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'var(--border2)'
            e.currentTarget.style.background = 'transparent'
          }}
        >
          <div style={{ fontSize: 28, opacity: .4 }}>＋</div>
          <span style={{
            fontSize: 13, fontWeight: 500, color: 'var(--text3)',
            fontFamily: 'DM Sans, sans-serif',
          }}>Nouveau domaine</span>
        </button>
      </div>
    </div>
  )
}

function DomainCard({ domain, onClick, due }: { domain: Domain; onClick: () => void; due: number }) {
  const { done, total } = countDone(domain.tree)
  const pct = total ? Math.round(done / total * 100) : 0
  const allDone = total > 0 && done === total

  return (
    <button onClick={onClick} style={{
      borderRadius: 16, padding: '24px 20px',
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      cursor: 'pointer', textAlign: 'left',
      transition: 'all .2s', minHeight: 180,
      display: 'flex', flexDirection: 'column', gap: 0,
      boxShadow: '0 1px 3px rgba(44,40,32,0.06)',
    }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-2px)'
        e.currentTarget.style.boxShadow = '0 6px 20px rgba(44,40,32,0.12)'
        e.currentTarget.style.borderColor = domain.color
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = 'translateY(0)'
        e.currentTarget.style.boxShadow = '0 1px 3px rgba(44,40,32,0.06)'
        e.currentTarget.style.borderColor = 'var(--border)'
      }}
    >
      {/* Color bar top */}
      <div style={{
        height: 3, borderRadius: 2, background: domain.color,
        width: `${pct}%`, minWidth: total > 0 ? 4 : 0,
        marginBottom: 20, transition: 'width .4s',
      }}/>

      {/* Icon */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ fontSize: 36, lineHeight: 1 }}>{domain.icon}</div>
        {due > 0 && (
          <span style={{ fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 20, background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
            🧠 {due}
          </span>
        )}
      </div>

      {/* Name */}
      <div style={{
        fontFamily: 'Lora, serif', fontSize: 16, fontWeight: 600,
        color: 'var(--text)', marginBottom: 'auto', lineHeight: 1.3,
      }}>
        {domain.name}
      </div>

      {/* Stats */}
      <div style={{ marginTop: 20 }}>
        {total === 0 ? (
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>Aucune étape</span>
        ) : allDone ? (
          <span style={{ fontSize: 11, color: 'var(--green)', fontWeight: 600 }}>✓ Terminé !</span>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text3)' }}>
                {done}/{total} étapes
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: domain.color }}>
                {pct}%
              </span>
            </div>
            <ProgressBar pct={pct} color={domain.color}/>
          </>
        )}
      </div>
    </button>
  )
}
