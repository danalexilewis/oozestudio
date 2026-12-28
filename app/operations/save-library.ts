import { operation } from '../data-access.ts'
import { validate } from '../domains/workshop.domain.ts'
import type { Library } from '../models/libraries.model.ts'
export const saveLibrary = {
  id: 'saveLibrary',
  title: 'Save library',
  purpose: 'Check project links and revision history before committing a local change.',
  ...operation(['readLibrary', 'updateLibrary'], (db, input: Library) => {
    if (input.sample !== db.readLibrary().sample) throw Error('Switch workspaces first.')
    validate(input)
    db.updateLibrary(input)
  }),
}
