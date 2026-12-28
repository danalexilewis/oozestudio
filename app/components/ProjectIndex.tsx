import { useState } from 'react'
import type { Library, Project } from '../models/libraries.model.ts'
import { refreshIllustration } from '../samples.ts'
import {
  pin,
  pinLimit,
  pinnedProjects,
  projectLook,
  projectStage,
} from '../domains/workshop.domain.ts'
import { Steps } from './internal/Steps.tsx'
import { Icon, type IconName } from './internal/Icon.tsx'
import { ProjectIcon } from './internal/ProjectIcon.tsx'
import { Sheet } from './internal/Sheet.tsx'

function ordinal(place: number) {
  if (place % 100 > 10 && place % 100 < 14) return place + 'th'
  if (place % 10 === 1) return place + 'st'
  if (place % 10 === 2) return place + 'nd'
  if (place % 10 === 3) return place + 'rd'
  return place + 'th'
}

// The icon shows how far a project has come. The words are the person's own next step if set.
function status(d: Library, p: Project): { icon: IconName; text: string } {
  const { stage, place } = projectStage(d, p)
  if (stage === 'printing') return { icon: 'start', text: 'Printing' }
  if (stage === 'queued') return { icon: 'queue', text: ordinal(place) + ' in queue' }
  if (stage === 'measure') return { icon: 'measure', text: p.next || 'Measure it' }
  if (stage === 'model') return { icon: 'projects', text: p.next || 'Has a model' }
  return { icon: 'idea', text: p.next || 'Idea' }
}

export function ProjectIndex({
  data,
  go,
  create,
  save,
  switchWorkspace,
}: {
  data: Library
  save: (next: Library) => Promise<void>
  go: (id: string) => void
  create: () => void
  switchWorkspace: () => void
}) {
  const [query, search] = useState('')
  const keyword = query.trim().toLowerCase()
  const [pinning, choosePin] = useState(false)
  const [error, report] = useState('')
  const active = data.projects.filter((p) => !p.archived)
  const pinned = pinnedProjects(data)
  const unpinned = active.filter((p) => !pinned.includes(p))
  const archived = data.projects.filter((p) => p.archived)
  const filtered = active.filter(
    (p) =>
      [p.title, p.goal, p.next].join(' ').toLowerCase().includes(keyword) ||
      data.items.some(
        (i) => i.links.includes(p.id) && (i.name + ' ' + i.tags).toLowerCase().includes(keyword),
      ),
  )
  // Pinned projects are at the top already, so the list leaves them out until there is a search.
  let listed = filtered
  if (!keyword) listed = unpinned

  function pinProject(p: Project) {
    try {
      report('')
      pin(data, p)
    } catch (reason) {
      return report(String(reason))
    }
    save(data)
      .then(() => choosePin(false))
      .catch((reason) => report(String(reason)))
  }

  function card(p: Project, index: number) {
    let cover = p.cover
    const look = projectLook(p)
    const { icon, text } = status(data, p)
    // Older sample libraries kept earlier drawings. Uploaded covers stay as they are.
    if (data.sample) cover = refreshIllustration(cover)
    let loading: 'eager' | 'lazy' = 'lazy'
    if (index === 0) loading = 'eager'
    return (
      <button className="card project-card" key={p.id} onClick={() => go(p.id)}>
        <div className="project-art" data-colour={look.colour}>
          {cover && <img src={cover} alt="" loading={loading} />}
          {!cover && <ProjectIcon look={look} />}
        </div>
        <div className="card-copy">
          <strong>{p.title}</strong>
          <span className="card-next">
            <Icon name={icon} />
            {text}
          </span>
        </div>
      </button>
    )
  }
  return (
    <>
      {data.sample && (
        <div className="sample-bar">
          <span>These are examples.</span>
          <button onClick={switchWorkspace}>
            <Icon name="library" />
            My library
          </button>
        </div>
      )}
      {(pinned.length > 0 || unpinned.length > 1) && (
        <nav className="pins" aria-label="Pinned projects">
          {pinned.map((p) => (
            <button
              key={p.id}
              className="look-button"
              aria-label={p.title}
              title={p.title}
              onClick={() => go(p.id)}
            >
              <ProjectIcon look={projectLook(p)} />
            </button>
          ))}
          {pinned.length < pinLimit && unpinned.length > 0 && (
            <button className="pin-slot" aria-label="Pin a project" onClick={() => choosePin(true)}>
              <Icon name="pin" />
            </button>
          )}
        </nav>
      )}
      {pinning && (
        <Sheet title="Pin a project" close={() => choosePin(false)}>
          {error && <p role="alert">{error}</p>}
          <ul className="pin-choices">
            {unpinned.map((p) => (
              <li key={p.id}>
                <button onClick={() => pinProject(p)}>
                  <ProjectIcon look={projectLook(p)} />
                  {p.title}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {active.length > 4 && (
        <input
          className="project-search"
          type="search"
          placeholder="Find a project or model"
          aria-label="Find a project or model"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {!active.length && (
        <section className="empty-workbench">
          <h2>What shall we make?</h2>
          <Steps />
          <button className="primary" onClick={create}>
            <Icon name="add" />
            New idea
          </button>
          {!data.sample && (
            <button className="quiet" onClick={switchWorkspace}>
              See examples
            </button>
          )}
        </section>
      )}
      {active.length > 0 && !filtered.length && <p>No projects match that search.</p>}
      <div className="project-grid">{listed.map(card)}</div>
      {archived.length > 0 && (
        <details className="archive-projects">
          <summary>Archived projects ({archived.length})</summary>
          <div className="project-grid">{archived.map(card)}</div>
        </details>
      )}
    </>
  )
}
