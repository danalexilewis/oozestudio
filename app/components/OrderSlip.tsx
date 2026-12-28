import type { Library, Project } from '../models/libraries.model.ts'
import { addSlip } from '../domains/workshop.domain.ts'
import { Sheet } from './internal/Sheet.tsx'
import { SlipForm } from './internal/SlipForm.tsx'

export function OrderSlip({
  data,
  project,
  model,
  save,
  done,
  close,
}: {
  data: Library
  project: Project
  model?: string
  save: (next: Library) => Promise<void>
  done: () => void
  close: () => void
}) {
  return (
    <Sheet title="Order slip" close={close}>
      <p className="sheet-subject">{project.title}</p>
      <SlipForm
        data={data}
        project={project}
        model={model}
        label="Add to queue"
        submit={async (next, details) => {
          const target = next.projects.find((p) => p.id === project.id)
          if (!target) throw Error('Project missing')
          addSlip(next, target, details)
          await save(next)
          done()
        }}
      />
    </Sheet>
  )
}
