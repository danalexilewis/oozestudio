import { samples } from './samples.ts'
import { useEffect, useState } from 'react'
import { load, persist, rememberWorkspace, startsInExamples } from './client.ts'
import type { Library } from './models/libraries.model.ts'
import { WorkshopPage } from './pages/WorkshopPage.tsx'
import './app.css'
export function App() {
  const [data, set] = useState<Library>()
  const [error, report] = useState('')
  async function workspace(sample: boolean) {
    let next = await load(sample)
    if (sample && !next.projects.length) next = await persist(next, await samples())
    rememberWorkspace(sample)
    set(next)
  }
  useEffect(() => {
    workspace(startsInExamples()).catch((e) => report(String(e)))
  }, [])
  async function save(next: Library) {
    if (data) {
      const saved = await persist(data, next)
      set((current) => {
        if (current?.sample === saved.sample) return saved
        return current
      })
    }
  }
  return (
    <main>
      <a href="#page-content" className="skip-link">
        Skip to content
      </a>
      {!data && (
        <header className="app-bar">
          <h1>Oozestudio</h1>
        </header>
      )}
      {error && <p role="alert">{error}</p>}
      {data && (
        <WorkshopPage
          key={String(data.sample)}
          data={data}
          save={save}
          switchWorkspace={() => workspace(!data.sample).catch((e) => report(String(e)))}
        />
      )}
    </main>
  )
}
