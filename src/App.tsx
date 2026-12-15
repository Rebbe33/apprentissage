import { useState, useEffect, useMemo, useRef } from 'react'
import { useStore } from './store'
import { useReviews } from './store/reviews'
import { ReviewSession } from './components/review/ReviewSession'
import { StepReviewModal } from './components/review/StepReviewModal'
import { HomeScreen } from './components/domain/HomeScreen'
import { TreeSidebar } from './components/tree/TreeSidebar'
import { NodeDetail, EmptyContent } from './components/tree/NodeDetail'
import { SessionView } from './components/session/SessionView'
import { GlobalSessionView } from './components/session/GlobalSessionView'
import { AddDomainModal, DeleteDomainModal } from './components/domain/DomainModals'
import { AddNodeModal } from './components/tree/AddNodeModal'
import { ImportModal } from './components/domain/ImportModal'
import { MenuIcon } from './components/ui'
import { countDone, findNode, getBreadcrumb } from './lib/tree'
import { readDeepLink, clearDeepLink } from './lib/deepLink'
import { todayStr } from './lib/srs'
import type { TreeNode, StepNode } from './types'

export default function App() {
  const {
    domains, activeDomainId, loading, error,
    loadDomains, addDomain, removeDomain, setActiveDomain,
    toggleStep, setNote, addNode, removeNode, toggleMode, addStep,
  } = useStore()

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [sessionNodeId, setSessionNodeId]   = useState<string | null>(null)
  const [globalSession, setGlobalSession]   = useState(false)
  const [sidebarOpen, setSidebarOpen]       = useState(false)
  const [showAddDomain, setShowAddDomain]   = useState(false)
  const [deleteDomainId, setDeleteDomainId] = useState<string | null>(null)
  const [showImport, setShowImport]         = useState(false)
  const [addNodeParent, setAddNodeParent]   = useState<string | null | undefined>(undefined)

  const [view, setView] = useState<'home' | 'domain' | 'review'>('home')
  const [reviewStepId, setReviewStepId] = useState<string | null>(null)

  const { cards: reviewCards, loadReviews } = useReviews()

  // Lien profond (?view=reviews ou ?domain=…&group=…&step=…) : lu une seule fois au démarrage,
  // appliqué quand les données sont chargées, puis retiré de l'adresse.
  const deepLink = useRef(readDeepLink())
  const [highlightStepId, setHighlightStepId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([loadDomains(), loadReviews()]).then(() => {
      if (cancelled) return
      const link = deepLink.current
      deepLink.current = null
      if (!link) return
      clearDeepLink()

      if (link.view === 'reviews') { setView('review'); return }
      if (!link.domain) return

      const d = useStore.getState().domains.find(x => x.id === link.domain)
      if (!d) return
      enterDomain(d.id)

      if (!link.group) return
      const g = findNode(d.tree, link.group)
      if (!g || g.type !== 'group') return
      if (link.step) {
        const st = findNode(g.children, link.step)
        if (!st || st.type !== 'step') return       // pas introuvable : on ouvre simplement le cours
        setSelectedNodeId(g.id)
        setHighlightStepId(st.id)
      } else {
        setSelectedNodeId(g.id)
      }
    })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // La mise en évidence disparaît d'elle-même
  useEffect(() => {
    if (!highlightStepId) return
    const t = setTimeout(() => setHighlightStepId(null), 5000)
    return () => clearTimeout(t)
  }, [highlightStepId])

  // Compteurs de cartes : par palier, par domaine, et total du jour
  const { countsByStep, dueByDomain, dueTotal } = useMemo(() => {
    const today = todayStr()
    const countsByStep: Record<string, { total: number; due: number }> = {}
    const dueByDomain: Record<string, number> = {}
    let dueTotal = 0
    for (const c of reviewCards) {
      const e = (countsByStep[c.step_id] ??= { total: 0, due: 0 })
      e.total++
      if (c.due_date <= today) {
        e.due++
        dueTotal++
        dueByDomain[c.domain_id] = (dueByDomain[c.domain_id] ?? 0) + 1
      }
    }
    return { countsByStep, dueByDomain, dueTotal }
  }, [reviewCards])

  // Desktop: sidebar always open when in domain view
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const handler = (e: MediaQueryListEvent) => { if (e.matches && view === 'domain') setSidebarOpen(true) }
    if (mq.matches && view === 'domain') setSidebarOpen(true)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [view])

  const domain = domains.find(d => d.id === activeDomainId)

  const enterDomain = (id: string) => {
    setActiveDomain(id)
    setSelectedNodeId(null)
    setSessionNodeId(null)
    setGlobalSession(false)
    setView('domain')
    if (window.innerWidth >= 768) setSidebarOpen(true)
    else setSidebarOpen(false)
  }

  const goHome = () => {
    setView('home')
    setSidebarOpen(false)
    setSelectedNodeId(null)
    setSessionNodeId(null)
    setGlobalSession(false)
  }

  const handleImport = async (tree: TreeNode[]) => {
    if (!activeDomainId) return
    for (const node of tree) {
      await addNode(activeDomainId, null, node)
    }
  }

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14, color: 'var(--text3)' }}>
      <div style={{ fontSize: 28 }}>⏳</div>
      <span style={{ fontSize: 13, fontFamily: 'DM Sans' }}>Chargement...</span>
    </div>
  )

  return (
    <>
      {/* ── TOPBAR ─────────────────────────────────────── */}
      <div className="topbar" style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px',
        height: 52, flexShrink: 0, minWidth: 0,
        background: 'var(--surface)', borderBottom: '1px solid var(--border)',
      }}>
        {/* Hamburger on mobile in domain view */}
        {view === 'domain' && domain && (
          <button className="md:hidden burger" onClick={() => setSidebarOpen(o => !o)} aria-label="Ouvrir le plan"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text2)', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, flexShrink: 0 }}>
            <MenuIcon/>
          </button>
        )}

        {/* Logo / back button */}
        {view === 'domain' ? (
          <button onClick={goHome} aria-label="Retour à l'accueil" style={{
            display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
            background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'DM Sans',
            minHeight: 36, padding: '0 4px',
          }}>
            <span style={{ fontSize: 16, color: 'var(--text2)' }}>←</span>
            <span className="topbar-word" style={{ fontFamily: 'Lora, serif', fontWeight: 600, fontSize: 17, color: 'var(--text)', letterSpacing: -.3 }}>
              Skill<span style={{ color: 'var(--accent)' }}>Forge</span>
            </span>
          </button>
        ) : (
          <div style={{ fontFamily: 'Lora, serif', fontWeight: 600, fontSize: 17, color: 'var(--text)', letterSpacing: -.3 }}>
            Skill<span style={{ color: 'var(--accent)' }}>Forge</span>
          </div>
        )}

        {/* Domain name + progress when inside a domain */}
        {view === 'domain' && domain && (() => {
          const { done, total } = countDone(domain.tree)
          const pct = total ? Math.round(done / total * 100) : 0
          return (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: 20, padding: '4px 12px 4px 8px', minWidth: 0, flexShrink: 1,
            }}>
              <span style={{ fontSize: 14, flexShrink: 0 }}>{domain.icon}</span>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{domain.name}</span>
              {total > 0 && (
                <span style={{ fontSize: 11, color: 'var(--text3)', whiteSpace: 'nowrap', flexShrink: 0 }}>{done}/{total}</span>
              )}
              {total > 0 && (
                <div className="hide-xs" style={{ width: 40, height: 3, borderRadius: 2, background: 'var(--surface3)', overflow: 'hidden', flexShrink: 0 }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: domain.color, borderRadius: 2, transition: 'width .4s' }}/>
                </div>
              )}
            </div>
          )
        })()}

        <div style={{ flex: 1, minWidth: 0 }}/>

        {/* Global session button — only in domain view */}
        {view === 'domain' && domain && domain.tree.length > 0 && (
          <button onClick={() => { setGlobalSession(true); setSessionNodeId(null); setSelectedNodeId(null) }}
            aria-label="Séance globale"
            style={{
              padding: '7px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, flexShrink: 0,
              background: globalSession ? domain.color : 'var(--accent-light)',
              border: `1px solid ${domain.color}`,
              color: globalSession ? '#fff' : domain.color,
              cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all .15s', whiteSpace: 'nowrap',
            }}>
            ✦<span className="hide-xs"> Séance globale</span>
          </button>
        )}

        {error && (
          <div style={{ fontSize: 11, padding: '4px 10px', borderRadius: 6, background: 'var(--red-light)', color: 'var(--red)', border: '1px solid #f0c0bb', maxWidth: '40%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            ⚠ {error}
          </div>
        )}
      </div>

      {/* ── CONTENT ────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>

        {/* HOME SCREEN */}
        {view === 'home' && (
          <HomeScreen
            domains={domains}
            onSelect={enterDomain}
            onAdd={() => setShowAddDomain(true)}
            dueTotal={dueTotal}
            cardTotal={reviewCards.length}
            dueByDomain={dueByDomain}
            onStartReview={() => setView('review')}
          />
        )}

        {/* REVIEW SCREEN */}
        {view === 'review' && (
          <ReviewSession domains={domains} onClose={() => setView('home')}/>
        )}

        {/* DOMAIN VIEW */}
        {view === 'domain' && (
          <>
            {!domain ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)', fontSize: 13 }}>
                Domaine introuvable
              </div>
            ) : (
              <>
                <TreeSidebar
                  domain={domain} selectedId={selectedNodeId}
                  isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)}
                  onSelect={id => { setSelectedNodeId(id); setSessionNodeId(null); setGlobalSession(false) }}
                  onAddRoot={() => setAddNodeParent(null)}
                  onAddChild={parentId => setAddNodeParent(parentId)}
                  onDelete={nodeId => { removeNode(activeDomainId!, nodeId); if (selectedNodeId === nodeId) setSelectedNodeId(null) }}
                  onToggleMode={nodeId => toggleMode(activeDomainId!, nodeId)}
                  onImport={() => setShowImport(true)}
                  onDeleteDomain={() => setDeleteDomainId(domain.id)}
                />

                <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  {globalSession ? (
                    <GlobalSessionView
                      domain={domain}
                      onClose={() => setGlobalSession(false)}
                      onToggleStep={id => toggleStep(activeDomainId!, id)}
                      onNoteStep={(id, note) => setNote(activeDomainId!, id, note)}
                    />
                  ) : sessionNodeId ? (
                    <SessionView
                      domain={domain} nodeId={sessionNodeId}
                      onClose={() => setSessionNodeId(null)}
                      onToggleStep={id => toggleStep(activeDomainId!, id)}
                      onNoteStep={(id, note) => setNote(activeDomainId!, id, note)}
                    />
                  ) : selectedNodeId ? (
                    <NodeDetail
                      domain={domain} nodeId={selectedNodeId}
                      onToggleStep={id => toggleStep(activeDomainId!, id)}
                      onNoteStep={(id, note) => setNote(activeDomainId!, id, note)}
                      onAddStep={(parentId, name) => addStep(activeDomainId!, parentId, name)}
                      onStartSession={id => setSessionNodeId(id)}
                      onOpenSidebar={() => setSidebarOpen(true)}
                      reviewCounts={countsByStep}
                      onOpenReviews={id => setReviewStepId(id)}
                      highlightStepId={highlightStepId}
                    />
                  ) : (
                    <EmptyContent domain={domain} onOpenSidebar={() => setSidebarOpen(true)}/>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ── MODALS ─────────────────────────────────────── */}
      {showAddDomain && (
        <AddDomainModal
          onClose={() => setShowAddDomain(false)}
          onAdd={d => { addDomain(d) }}
        />
      )}
      {addNodeParent !== undefined && (
        <AddNodeModal
          onClose={() => setAddNodeParent(undefined)}
          onAdd={node => { if (activeDomainId) addNode(activeDomainId, addNodeParent ?? null, node); setAddNodeParent(undefined) }}
        />
      )}
      {deleteDomainId && (
        <DeleteDomainModal
          domainName={domains.find(d => d.id === deleteDomainId)?.name ?? ''}
          onClose={() => setDeleteDomainId(null)}
          onConfirm={() => { removeDomain(deleteDomainId!); goHome() }}
        />
      )}
      {reviewStepId && domain && (() => {
        const node = findNode(domain.tree, reviewStepId)
        if (!node || node.type !== 'step') return null
        const path = (getBreadcrumb(domain.tree, reviewStepId) ?? []).slice(0, -1)
        return (
          <StepReviewModal
            domain={domain}
            step={node as StepNode}
            path={path}
            cards={reviewCards.filter(c => c.step_id === reviewStepId)}
            onClose={() => setReviewStepId(null)}
          />
        )
      })()}
      {showImport && domain && (
        <ImportModal
          domainName={domain.name}
          onClose={() => setShowImport(false)}
          onImport={handleImport}
        />
      )}
    </>
  )
}
