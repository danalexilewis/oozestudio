import type { Filament } from '../../models/libraries.model.ts'
import { colours } from './filament.ts'

export function FilamentName({ filament }: { filament?: Filament }) {
  if (!filament) return <>No filament set</>
  const known = colours[filament.colour]
  return (
    <span className="filament-name">
      {known && <i className="dot" style={{ background: known }} />}
      {filament.colour} {filament.material}
    </span>
  )
}
