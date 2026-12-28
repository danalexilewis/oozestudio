import { librariesTable, type Library } from '../models/libraries.model.ts'
import type { Store } from '../storage.ts'
export const modelId = 'libraries'
export const modelInfo = {
  domain: 'workshop',
  name: 'Libraries',
  record: 'Library',
  references: {},
} as const
export const methods = { readLibrary: 'Read', updateLibrary: 'Update' } as const
export function librariesModel(data: Store) {
  return {
    readLibrary() {
      return data.libraries[0]
    },
    updateLibrary(value: Library) {
      data.libraries = [librariesTable.parse(value)]
    },
  }
}
