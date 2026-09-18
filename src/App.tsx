import { useState, useEffect } from 'react'
import { useStore } from './store'
import { HomeScreen } from './components/domain/HomeScreen'
import { TreeSidebar } from './components/tree/TreeSidebar'
import { NodeDetail, EmptyContent } from './components/tree/NodeDetail'
import { SessionView } from './components/session/SessionView'
import { GlobalSessionView } from './components/session/GlobalSessionView'
import { AddDomainModal, DeleteDomainModal } from './components/domain/DomainModals'
import { AddNodeModal } from './components/tree/AddNodeModal'
import { ImportModal } from './components/domain/ImportModal'
import { MenuIcon } from './components/ui'
import { countDone } from './lib/tree'
import type { TreeNode } from './types'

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

  // null = home screen, string = active domain
  const [view, setView] = useState<'home' | 'domain'>('home')

  useEffect(() => { loadDomains() }, [])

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
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px',
        height: 52, flexShrink: 0,
        background: 'var(--surface)', borderBottom: '1px solid var(--border)',
      }}>
        {/* Hamburger on mobile in domain view */}
        {view === 'domain' && domain && (
          <button className="md:hidden" onClick={() => setSidebarOpen(o => !o)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text2)', display: 'flex', alignItems: 'center', padding: 4 }}>
            <MenuIcon/>
          </button>
        )}

        {/* Logo / back button */}
        {view === 'domain' ? (
          <button onClick={goHome} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'DM Sans',
          }}>
            <span style={{ fontSize: 13, color: 'var(--text3)' }}>←</span>
            <span style={{ fontFamily: 'Lora, serif', fontWeight: 600, fontSize: 17, color: 'var(--text)', letterSpacing: -.3 }}>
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
              borderRadius: 20, padding: '4px 12px 4px 8px', flexShrink: 0,
            }}>
              <span style={{ fontSize: 14 }}>{domain.icon}</span>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', whiteSpace: 'nowrap' }}>{domain.name}</span>
              {total > 0 && (
                <span style={{ fontSize: 11, color: 'var(--text3)', whiteSpace: 'nowrap' }}>{done}/{total}</span>
              )}
              {total > 0 && (
                <div style={{ width: 40, height: 3, borderRadius: 2, background: 'var(--surface3)', overflow: 'hidden', flexShrink: 0 }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: domain.color, borderRadius: 2, transition: 'width .4s' }}/>
                </div>
              )}
            </div>
          )
        })()}

        {/* Global session button — only in domain view */}
        {view === 'domain' && domain && domain.tree.length > 0 && (
          <button onClick={() => { setGlobalSession(true); setSessionNodeId(null); setSelectedNodeId(null) }}
            style={{
              marginLeft: 'auto', padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
              background: globalSession ? domain.color : 'var(--accent-light)',
              border: `1px solid ${domain.color}`,
              color: globalSession ? '#fff' : domain.color,
              cursor: 'pointer', fontFamily: 'DM Sans', transition: 'all .15s', whiteSpace: 'nowrap',
            }}>
            ✦ Séance globale
          </button>
        )}

        {/* Delete button for current domain */}
        {view === 'domain' && domain && (
          <button onClick={() => setDeleteDomainId(domain.id)}
            style={{
              marginLeft: view === 'domain' && domain.tree.length > 0 ? 0 : 'auto',
              padding: '6px 10px', borderRadius: 8, fontSize: 11,
              background: 'transparent', border: '1px solid var(--border)',
              color: 'var(--text3)', cursor: 'pointer', fontFamily: 'DM Sans',
              transition: 'all .15s', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--red)'; e.currentTarget.style.borderColor = 'var(--red)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.borderColor = 'var(--border)' }}>
            Supprimer
          </button>
        )}

        {error && (
          <div style={{ fontSize: 11, padding: '4px 10px', borderRadius: 6, background: 'var(--red-light)', color: 'var(--red)', border: '1px solid #f0c0bb', marginLeft: 'auto' }}>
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
          />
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
