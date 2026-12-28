import { models } from '../data-access.ts'
import { saveLibrary } from '../operations/save-library.ts'
import type { Store } from '../storage.ts'

// Every request the screens can make.
export const appService = {
  id: 'app:service',
  title: 'App service',
  actions: {
    saveLibrary,
  },
}

type Actions = typeof appService.actions
type Name = keyof Actions
export type Service = { [K in Name]: ReturnType<Actions[K]['bind']> }

// Each request loads what is saved, runs one operation and saves the result. An operation
// that refuses throws before the save, so it changes nothing.
export function connect(load: () => Store, save: (data: Store) => void) {
  function call(name: Name, input: unknown) {
    const data = load()
    const run = appService.actions[name].bind(models(data)) as (input: unknown) => unknown
    const result = run(input)
    save(data)
    return result
  }
  const names = Object.keys(appService.actions) as Name[]
  const requests = names.map((name) => [name, (input: unknown) => call(name, input)])
  return Object.fromEntries(requests) as Service
}
