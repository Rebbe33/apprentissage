import { useState } from 'react'
import { Modal, ModalTitle, Btn } from '../ui'
import { useReviews } from '../../store/reviews'
import {
  parseCards, buildCoursePrompt, buildCatchupPrompt, claudeNewChatUrl, daysUntil, todayStr,
  type ReviewCard, type PromptContext,
} from '../../lib/srs'
import type { Domain, StepNode } from '../../types'

interface Props {
  domain: Domain
  step: StepNode
  path: string[]            // chemin du palier, sans son propre nom
  cards: ReviewCard[]       // cartes déjà importées pour ce palier
  onClose: () => void
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function PromptLauncher({ label, hint, getText }: { label: string; hint: string; getText: () => string }) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copy = async () => {
    const ok = await copyText(getText())
    setCopied(ok ? 'ok' : 'fail')
    setTimeout(() => setCopied('idle'), 2000)
  }
  return (
    <div style={{ flex: 1, minWidth: 200, display: 'flex', gap: 6 }}>
      {/* Lien : ouvre une nouvelle conversation Claude avec le prompt prérempli */}
      <a
        href={claudeNewChatUrl(getText())}
        target="_blank" rel="noopener noreferrer"
        style={{
          flex: 1, textAlign: 'left', padding: '10px 12px', borderRadius: 10, textDecoration: 'none',
          background: 'var(--accent-light)', border: '1px solid var(--accent)',
          fontFamily: 'DM Sans, sans-serif',
        }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>💬 {label}</div>
        <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2, lineHeight: 1.4 }}>{hint}</div>
      </a>
      {/* Secours : copier le texte (ex. si le lien n'ouvre pas la bonne appli) */}
      <button onClick={copy} title="Copier le prompt à la place" style={{
        width: 40, borderRadius: 10, cursor: 'pointer', fontSize: 13,
        background: copied === 'ok' ? 'var(--green-light)' : 'var(--bg2)',
        border: `1px solid ${copied === 'ok' ? '#b8d8c4' : 'var(--border)'}`,
        color: copied === 'ok' ? 'var(--green)' : copied === 'fail' ? 'var(--red)' : 'var(--text3)',
      }}>{copied === 'ok' ? '✓' : copied === 'fail' ? '!' : '⎘'}</button>
    </div>
  )
}

const sectionLabel: React.CSSProperties = {
  fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase',
  color: 'var(--text3)', marginBottom: 8,
}

export function StepReviewModal({ domain, step, path, cards, onClose }: Props) {
  const { importCards, forgetStep, removeCard, error } = useReviews()
  const [raw, setRaw] = useState('')
  const [msgs, setMsgs] = useState<{ kind: 'ok' | 'err'; text: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [confirmForget, setConfirmForget] = useState(false)

  const today = todayStr()
  const dueCount = cards.filter(c => c.due_date <= today).length

  const ctx = (): PromptContext => ({
    domainName: domain.name,
    path,
    stepName: step.name,
    note: step.note,
    existingQuestions: cards.map(c => c.question),
  })

  const doImport = async () => {
    const { cards: parsed, errors } = parseCards(raw)
    const out: { kind: 'ok' | 'err'; text: string }[] = errors.map(text => ({ kind: 'err', text }))
    if (parsed.length > 0) {
      setBusy(true)
      const ok = await importCards(domain.id, step.id, step.name, parsed)
      setBusy(false)
      if (ok) {
        out.unshift({ kind: 'ok', text: `${parsed.length} carte${parsed.length > 1 ? 's' : ''} importée${parsed.length > 1 ? 's' : ''} — à réviser dès aujourd'hui.` })
        setRaw('')
      }
    }
    setMsgs(out)
  }

  return (
    <Modal onClose={onClose} wide>
      <ModalTitle>🧠 Révisions du palier</ModalTitle>
      <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: -10, marginBottom: 18, lineHeight: 1.5 }}>
        {step.name}
      </div>

      {/* 1. Cours */}
      <div style={{ marginBottom: 20 }}>
        <div style={sectionLabel}>1 · Faire le cours avec Claude</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <PromptLauncher
            label="Démarrer le cours"
            hint="Nouveau palier : cours interactif puis cartes."
            getText={() => buildCoursePrompt(ctx())}
          />
          <PromptLauncher
            label="Rattrapage express"
            hint="Palier déjà étudié : révision puis cartes."
            getText={() => buildCatchupPrompt(ctx())}
          />
        </div>
        <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 8, lineHeight: 1.5 }}>
          Ça ouvre une nouvelle conversation avec le prompt déjà rempli : il ne reste qu'à l'envoyer. À la fin du cours, Claude te donne un bloc de cartes à coller ci-dessous. Le bouton ⎘ copie le prompt à la place.
        </p>
      </div>

      {/* 2. Import */}
      <div style={{ marginBottom: 20 }}>
        <div style={sectionLabel}>2 · Importer les cartes</div>
        <textarea
          value={raw} onChange={e => { setRaw(e.target.value); setMsgs([]) }}
          placeholder='Colle ici le JSON de Claude : [{"question": "...", "reponse": "...", "type": "rappel"}]'
          style={{
            width: '100%', minHeight: 96, padding: '9px 12px', borderRadius: 8, fontSize: 12,
            background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text)',
            fontFamily: 'ui-monospace, Menlo, monospace', resize: 'vertical', outline: 'none',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <Btn variant="primary" size="sm" onClick={doImport} disabled={busy || !raw.trim()}>
            {busy ? 'Import…' : 'Importer les cartes'}
          </Btn>
        </div>
        {msgs.map((m, i) => (
          <div key={i} style={{
            marginTop: 6, fontSize: 12, padding: '7px 10px', borderRadius: 6, lineHeight: 1.5,
            background: m.kind === 'ok' ? 'var(--green-light)' : 'var(--red-light)',
            color: m.kind === 'ok' ? 'var(--green)' : 'var(--red)',
            border: `1px solid ${m.kind === 'ok' ? '#b8d8c4' : '#f0c0bb'}`,
          }}>{m.kind === 'ok' ? '✓ ' : '⚠ '}{m.text}</div>
        ))}
        {error && (
          <div style={{ marginTop: 6, fontSize: 12, padding: '7px 10px', borderRadius: 6, background: 'var(--red-light)', color: 'var(--red)', border: '1px solid #f0c0bb', lineHeight: 1.5 }}>
            ⚠ {error}<br/>
            <span style={{ fontSize: 11 }}>Si c'est la première fois : exécute le fichier <code>supabase_reviews.sql</code> dans Supabase.</span>
          </div>
        )}
      </div>

      {/* 3. Cartes existantes */}
      <div>
        <div style={{ ...sectionLabel, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Cartes de ce palier ({cards.length}){dueCount > 0 && ` · ${dueCount} à réviser`}</span>
          {cards.length > 0 && !confirmForget && (
            <button onClick={() => setConfirmForget(true)} style={{
              fontSize: 11, fontWeight: 500, textTransform: 'none', letterSpacing: 0, cursor: 'pointer',
              padding: '3px 9px', borderRadius: 6, background: 'none', border: '1px solid var(--border2)',
              color: 'var(--red)', fontFamily: 'DM Sans, sans-serif',
            }}>😵 J'ai oublié ce palier</button>
          )}
        </div>

        {confirmForget && (
          <div style={{ marginBottom: 10, padding: '10px 12px', borderRadius: 8, background: 'var(--red-light)', border: '1px solid #f0c0bb', fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
            Toutes les cartes de ce palier repartent de zéro et reviennent dans ta révision du jour.
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <Btn size="sm" variant="primary" onClick={() => { forgetStep(step.id); setConfirmForget(false) }}>Oui, relancer</Btn>
              <Btn size="sm" onClick={() => setConfirmForget(false)}>Annuler</Btn>
            </div>
          </div>
        )}

        {cards.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.6 }}>
            Pas encore de cartes pour ce palier.
          </p>
        ) : (
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
            {cards.map((c, i) => {
              const d = daysUntil(c.due_date, today)
              return (
                <div key={c.id} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 12px',
                  borderBottom: i < cards.length - 1 ? '1px solid var(--border)' : 'none',
                  background: 'var(--surface)',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.45 }}>
                      {c.type === 'pratique' && <span title="À pratiquer">🛠 </span>}{c.question}
                    </div>
                    <div style={{ fontSize: 10, color: d <= 0 ? domain.color : 'var(--text3)', marginTop: 3, fontWeight: d <= 0 ? 600 : 400 }}>
                      {d <= 0 ? 'À réviser' : d === 1 ? 'Demain' : `Dans ${d} jours`}
                    </div>
                  </div>
                  <button onClick={() => removeCard(c.id)} title="Supprimer la carte" style={{
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 15, lineHeight: 1, padding: 2,
                  }}>×</button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
        <Btn onClick={onClose}>Fermer</Btn>
      </div>
    </Modal>
  )
}
