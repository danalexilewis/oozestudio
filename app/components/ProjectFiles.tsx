import { useState } from 'react'
import type { Library, Project, Item } from '../models/libraries.model.ts'
import {
  choose,
  isModel,
  isViewableModel,
  locationOf,
  matches,
  queue,
} from '../domains/workshop.domain.ts'
import { download, attachment } from '../client.ts'
import { AskSheet } from './internal/AskSheet.tsx'
import { Icon } from './internal/Icon.tsx'

function noteIcon(i: Item) {
  if (i.kind === 'Measurement') return 'measure'
  if (i.kind === 'Link') return 'link'
  if (i.thumb) return 'photo'
  return 'note'
}

export function ProjectFiles({
  d,
  p,
  save,
  viewModel,
  addNote,
  order,
}: {
  d: Library
  p: Project
  save: (next: Library) => Promise<void>
  viewModel: (item: Item) => void
  addNote: () => void
  order: (model: string) => void
}) {
  const [q, search] = useState('')
  const [modelLimit, showModels] = useState(24)
  const [noteLimit, showNotes] = useState(24)
  const [error, report] = useState('')
  const [selected, pick] = useState<string[]>([])
  const [selecting, select] = useState(false)
  const [compare, show] = useState(false)
  const [asking, ask] = useState<{ item: string; about: 'tags' | 'length' }>()
  const asked = d.items.find((i) => i.id === asking?.item)
  const linked = d.items.filter((i) => i.links.includes(p.id))
  const models = linked.filter(isModel)
  const notes = linked.filter((i) => !isModel(i))
  const visible = models.filter((i) => {
    if (compare) return selected.includes(i.id)
    return matches(d, i, q, 'All')
  })
  async function act(fn: () => void | Promise<void>) {
    try {
      report('')
      await fn()
    } catch (e) {
      report(String(e))
    }
  }
  function revision(i: Item) {
    return d.items.filter((x) => x.model === i.model).findIndex((x) => x.id === i.id) + 1
  }
  function details(i: Item) {
    return (
      <details className="file-options">
        <summary>Options</summary>
        {p.parts
          .filter((a) => a.chosen === i.id)
          .map((a) => (
            <label key={a.id}>
              Why this one?
              <input
                defaultValue={a.reason}
                placeholder="Optional"
                onBlur={(event) => {
                  const reason = event.target.value.trim()
                  if (reason === a.reason) return
                  void act(() => {
                    a.reason = reason
                    return save(d)
                  })
                }}
              />
            </label>
          ))}
        {isModel(i) && (
          <>
            <div className="inline-actions">
              {['Preview', 'Convert to STL', 'Block template'].map((action) => (
                <button
                  key={action}
                  onClick={() =>
                    void act(() => {
                      if (action === 'Block template') {
                        ask({ item: i.id, about: 'length' })
                        return
                      }
                      queue(d, i, action)
                      return save(d)
                    })
                  }
                >
                  {action}
                </button>
              ))}
              {i.pc && !i.body && (
                <button
                  onClick={() =>
                    void act(() => {
                      queue(d, i, 'Copy original')
                      return save(d)
                    })
                  }
                >
                  Request local copy
                </button>
              )}
            </div>
            <label className="upload">
              Add revision
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file)
                    void act(async () => {
                      const next = await attachment(file, p.id)
                      if (!isModel(next)) throw Error('Select a model.')
                      next.model = i.model
                      next.links = [...i.links]
                      next.source = i.source
                      next.tags = i.tags
                      d.items.push(next)
                      await save(d)
                    })
                }}
              />
            </label>
          </>
        )}
        <div className="inline-actions">
          {i.body && <button onClick={() => download(i.name, i.body)}>Download</button>}
          {i.thumb && (
            <button
              onClick={() =>
                void act(() => {
                  p.cover = i.thumb
                  return save(d)
                })
              }
            >
              Use as cover
            </button>
          )}
          <button onClick={() => ask({ item: i.id, about: 'tags' })}>Edit tags</button>
        </div>
        {i.pc && <small>{i.pc}</small>}
        {d.projects.length > 1 && (
          <fieldset className="project-links">
            <legend>Projects</legend>
            {d.projects.map((project) => (
              <label key={project.id} className="choice-control">
                <input
                  type="checkbox"
                  checked={i.links.includes(project.id)}
                  disabled={i.links.length === 1 && i.links.includes(project.id)}
                  onChange={(e) => {
                    const checked = e.target.checked
                    void act(() => {
                      if (checked) i.links.push(project.id)
                      else i.links = i.links.filter((id) => id !== project.id)
                      return save(d)
                    })
                  }}
                />
                {project.title}
              </label>
            ))}
          </fieldset>
        )}
      </details>
    )
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <section
        id="project-files"
        className="catalogue project-section"
        aria-label="Models"
        hidden={!models.length}
      >
        <div className="section-heading">
          <h2>
            Models <span className="section-count">{models.length}</span>
          </h2>
        </div>
        {models.length > 1 && (
          <div className="file-toolbar">
            {models.length > 4 && !compare && (
              <input
                type="search"
                aria-label="Find a model"
                placeholder="Find a model"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            )}
            {!selecting && (
              <button className="quiet" onClick={() => select(true)}>
                Compare models
              </button>
            )}
            {selecting && (
              <button
                className="quiet"
                onClick={() => {
                  select(false)
                  show(false)
                  pick([])
                }}
              >
                Done comparing
              </button>
            )}
            {selecting && selected.length > 1 && !compare && (
              <button onClick={() => show(true)}>Compare selected</button>
            )}
          </div>
        )}
        {models.length > 0 && !visible.length && <p>No matching models.</p>}
        <div className="file-grid" data-compare={compare}>
          {visible.slice(0, modelLimit).map((i) => {
            const preferred = p.parts.filter((a) => a.chosen === i.id)
            return (
              <article key={i.id} className="file-card">
                <div className="file-lead">
                  <div className="file-thumbnail">
                    {i.thumb && <img src={i.thumb} alt="" loading="lazy" />}
                    {!i.thumb && <Icon name="projects" />}
                  </div>
                  <div>
                    <h3>{i.name}</h3>
                    <small>
                      {locationOf(i)} · {i.kind.toUpperCase()} · v{revision(i)}
                    </small>
                    {preferred.length > 0 && (
                      <span className="status-pill">
                        <Icon name="check" />
                        Chosen
                      </span>
                    )}
                    {matches(d, i, '', 'Duplicates') && <mark>Exact duplicate</mark>}
                    {i.tags && <small>{i.tags}</small>}
                  </div>
                </div>
                {selecting && !compare && (
                  <label className="choice-control">
                    <input
                      type="checkbox"
                      checked={selected.includes(i.id)}
                      onChange={(e) => {
                        if (e.target.checked) pick([...selected, i.id])
                        else pick(selected.filter((id) => id !== i.id))
                      }}
                    />
                    Compare
                  </label>
                )}
                <div className="inline-actions file-actions">
                  {isViewableModel(i) && (
                    <button aria-label="View in 3D" onClick={() => viewModel(i)}>
                      <Icon name="projects" />
                      3D
                    </button>
                  )}
                  <button aria-label="Add to queue" onClick={() => order(i.id)}>
                    <Icon name="queue" />
                    Queue
                  </button>
                  {p.parts
                    .filter((a) => a.chosen !== i.id)
                    .map((a) => (
                      <button
                        key={a.id}
                        onClick={() =>
                          void act(() => {
                            choose(p, a, i)
                            return save(d)
                          })
                        }
                      >
                        <Icon name="check" />
                        {p.parts.length === 1 && 'Choose'}
                        {p.parts.length > 1 && 'Choose for ' + a.name}
                      </button>
                    ))}
                </div>
                {details(i)}
              </article>
            )
          })}
        </div>
        {visible.length > modelLimit && (
          <button onClick={() => showModels(modelLimit + 24)}>Show more models</button>
        )}
      </section>
      <section className="project-section" aria-label="Notes">
        <div className="section-heading">
          <h2>Notes</h2>
          <button onClick={addNote}>
            <Icon name="note" />
            Add note
          </button>
        </div>
        <div className="reference-list">
          {notes.slice(0, noteLimit).map((i) => (
            <article key={i.id} className="reference-row">
              {i.thumb && <img src={i.thumb} alt="" loading="lazy" />}
              <div>
                <small className="eyebrow">
                  <Icon name={noteIcon(i)} />
                  {i.kind}
                </small>
                <h3>{i.name}</h3>
                {/^https?:\/\//i.test(i.source) && (
                  <a href={i.source} target="_blank" rel="noreferrer">
                    Open source
                  </a>
                )}
                {(i.body || i.thumb || d.projects.length > 1) && details(i)}
              </div>
            </article>
          ))}
        </div>
        {notes.length > noteLimit && (
          <button onClick={() => showNotes(noteLimit + 24)}>Show more references</button>
        )}
      </section>
      {asked && asking?.about === 'tags' && (
        <AskSheet
          title="Edit tags"
          label="Tags, with commas between"
          button="Save tags"
          value={asked.tags}
          optional
          close={() => ask(undefined)}
          answer={(tags) => {
            asked.tags = tags
            return save(d)
          }}
        />
      )}
      {asked && asking?.about === 'length' && (
        <AskSheet
          title="Block template"
          label="Length in mm, from 5 to 150"
          button="Make block"
          range={{ min: 5, max: 150 }}
          close={() => ask(undefined)}
          answer={(length) => {
            queue(d, asked, 'Block template', length)
            return save(d)
          }}
        />
      )}
    </>
  )
}
