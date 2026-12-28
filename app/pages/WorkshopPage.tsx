import { Journal } from '../components/Journal.tsx'
import { Computer } from '../components/Computer.tsx'
import { Chat } from '../components/Chat.tsx'
import { getPCModel, pairingCode } from '../client.ts'
import { ModelViewer } from '../components/ModelViewer.tsx'
import type { PreviewTarget } from '../models/preview.model.ts'
import { ProjectWorkspace } from '../components/ProjectWorkspace.tsx'
import { ProjectOptions } from '../components/ProjectOptions.tsx'
import { ProjectFiles } from '../components/ProjectFiles.tsx'
import { ProjectIndex } from '../components/ProjectIndex.tsx'
import { Printers } from '../components/Printers.tsx'
import { PrintQueue } from '../components/PrintQueue.tsx'
import { WorkspaceSettings } from '../components/WorkspaceSettings.tsx'
import { printQueue } from '../domains/workshop.domain.ts'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Item, Library } from '../models/libraries.model.ts'
import { NewIdea } from '../components/NewIdea.tsx'
import { OrderSlip } from '../components/OrderSlip.tsx'
import { AddToProject, type Addition } from '../components/AddToProject.tsx'
import { Icon, type IconName } from '../components/internal/Icon.tsx'

const mobileViewer = '(max-width: 700px), (pointer: coarse) and (hover: none)'

export function WorkshopPage({
  data,
  save,
  switchWorkspace,
}: {
  data: Library
  save: (d: Library) => Promise<void>
  switchWorkspace: () => void
}) {
  const [view, setView] = useState(() => {
    if (pairingCode()) return 'Chat'
    return 'Projects'
  })
  const content = useRef<HTMLDivElement>(null)
  const lastView = useRef(view)
  const pageScroll = useRef(new Map<string, number>())
  function go(next: string) {
    if (next === view) return
    pageScroll.current.set(view, window.scrollY)
    setView(next)
  }
  useLayoutEffect(() => {
    if (lastView.current === view) return
    lastView.current = view
    window.scrollTo(0, pageScroll.current.get(view) || 0)
    content.current?.focus({ preventScroll: true })
  }, [view])
  const [preview, setPreview] = useState<PreviewTarget>()
  const [smallScreen, setSmallScreen] = useState(() => window.matchMedia(mobileViewer).matches)
  const modelHistory = useId()
  const lastMobilePreview = useRef<PreviewTarget>(undefined)
  const returnTo = useRef<{ scroll: number; element: Element | null } | undefined>(undefined)
  useEffect(() => {
    const query = window.matchMedia(mobileViewer)
    const change = () => setSmallScreen(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])

  useLayoutEffect(() => {
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = previous
    }
  }, [])

  function recordPreviewEntry() {
    if (history.state?.printLibraryModel !== modelHistory)
      history.pushState({ ...history.state, printLibraryModel: modelHistory }, '')
  }

  function viewModel(target: PreviewTarget) {
    if (!preview) returnTo.current = { scroll: window.scrollY, element: document.activeElement }
    if (smallScreen) recordPreviewEntry()
    setPreview(target)
  }

  useLayoutEffect(() => {
    if (preview || !returnTo.current) return
    const saved = returnTo.current
    returnTo.current = undefined
    window.scrollTo(0, saved.scroll)
    if (saved.element instanceof HTMLElement) saved.element.focus({ preventScroll: true })
  }, [preview])

  function closePreview() {
    if (history.state?.printLibraryModel === modelHistory) history.back()
    else setPreview(undefined)
  }

  useEffect(() => {
    if (!preview || !smallScreen) return
    lastMobilePreview.current = preview
    recordPreviewEntry()
  }, [preview, smallScreen, modelHistory])

  useEffect(() => {
    function navigatePreview() {
      if (history.state?.printLibraryModel === modelHistory) {
        if (!preview && lastMobilePreview.current) viewModel(lastMobilePreview.current)
      } else if (preview) setPreview(undefined)
    }
    window.addEventListener('popstate', navigatePreview)
    return () => window.removeEventListener('popstate', navigatePreview)
  }, [preview, modelHistory])

  function viewItem(item: Item) {
    const target: PreviewTarget = {
      name: item.name,
      kind: item.kind,
      body: item.body,
      thumb: item.thumb,
      points: item.points,
    }
    if (item.pc && !item.body) target.load = () => getPCModel(data.sample, item)
    viewModel(target)
  }
  const [chatProject, setChatProject] = useState('')
  const [ideaOpen, openIdea] = useState(false)
  const [addition, add] = useState<Addition>()
  const [order, openOrder] = useState<{ model?: string }>()
  const [error, report] = useState('')
  const d = structuredClone(data)
  const p = d.projects.find((x) => x.id === view)
  const queueCount = printQueue(d).length

  let title = view
  if (view === 'Projects') title = 'My library'
  if (view === 'Projects' && data.sample) title = 'Examples'
  if (p) title = p.title

  function openChat() {
    if (p) setChatProject(p.id)
    go('Chat')
  }

  function tab(name: string, icon: IconName, selected: boolean, press: () => void) {
    return (
      <button aria-label={name} aria-pressed={selected} onClick={press}>
        <span className="tab-icon">
          <Icon name={icon} />
          {name === 'Queue' && queueCount > 0 && (
            <span className="nav-count" aria-hidden="true">
              {queueCount}
            </span>
          )}
        </span>
        {name}
      </button>
    )
  }
  return (
    <>
      {preview && (
        <ModelViewer
          key={preview.name}
          target={preview}
          fullPage={smallScreen}
          bedVolume={data.profile.volume}
          close={closePreview}
        />
      )}
      <header className="app-bar" hidden={smallScreen && !!preview}>
        <div className="app-title">
          {(p || view === 'Settings') && (
            <button className="icon-button" aria-label="Back" onClick={() => go('Projects')}>
              <Icon name="back" />
            </button>
          )}
          <h1>{title}</h1>
          {data.sample && view !== 'Settings' && view !== 'Projects' && (
            <span className="sample-tag">Sample</span>
          )}
        </div>
        <nav aria-label="Main">
          {tab('Projects', 'projects', view === 'Projects' || !!p, () => go('Projects'))}
          {tab('Queue', 'queue', view === 'Queue', () => go('Queue'))}
          <button className="tab-new" onClick={() => openIdea(true)}>
            <span className="tab-icon">
              <Icon name="add" />
            </span>
            New
          </button>
          {tab('Chat', 'chat', view === 'Chat', openChat)}
        </nav>
        <button
          className="icon-button"
          aria-label="Settings"
          aria-pressed={view === 'Settings'}
          onClick={() => go('Settings')}
        >
          <Icon name="settings" />
        </button>
      </header>
      <div hidden={smallScreen && !!preview}>
        {ideaOpen && (
          <NewIdea
            data={data}
            save={save}
            close={() => openIdea(false)}
            done={() => {
              openIdea(false)
              go('Projects')
              window.scrollTo(0, 0)
            }}
          />
        )}
        {p && addition && (
          <AddToProject
            data={data}
            project={p}
            kind={addition}
            save={save}
            close={() => add(undefined)}
          />
        )}
        {p && order && (
          <OrderSlip
            data={data}
            project={p}
            model={order.model}
            save={save}
            close={() => openOrder(undefined)}
            done={() => {
              openOrder(undefined)
              go('Queue')
            }}
          />
        )}
        <div id="page-content" ref={content} tabIndex={-1} className="workspace-content">
          {error && <p role="alert">{error}</p>}
          {view === 'Settings' && (
            <WorkspaceSettings d={d} save={save} switchWorkspace={switchWorkspace} />
          )}
          <Computer data={data} visible={view === 'Settings'} save={save} viewModel={viewItem} />
          {view === 'Projects' && (
            <ProjectIndex
              data={d}
              go={go}
              create={() => openIdea(true)}
              save={save}
              switchWorkspace={switchWorkspace}
            />
          )}
          {view === 'Chat' && (
            <Chat data={data} preferredProject={chatProject} save={save} viewModel={viewModel} />
          )}
          {view === 'Queue' && (
            <>
              <Printers d={d} save={save} />
              <PrintQueue d={d} save={save} go={go} viewModel={viewItem} />
            </>
          )}
          {p && (
            <>
              <ProjectWorkspace
                key={p.id}
                d={d}
                p={p}
                save={save}
                viewModel={viewItem}
                queuePage={() => go('Queue')}
                order={(model) => openOrder({ model })}
                add={add}
              />
              <ProjectFiles
                key={'files-' + p.id}
                d={d}
                p={p}
                save={save}
                viewModel={viewItem}
                addNote={() => add('Note')}
                order={(model) => openOrder({ model })}
              />
              <Journal key={'journal-' + p.id} d={d} p={p} save={save} />
              <ProjectOptions key={'options-' + p.id} d={d} p={p} save={save} />
            </>
          )}
        </div>
      </div>
    </>
  )
}
