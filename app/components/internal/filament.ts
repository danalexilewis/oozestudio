export const materials = ['PLA', 'PETG', 'TPU', 'ABS', 'ASA']

export const colours: Record<string, string> = {
  Black: '#22262c',
  White: '#ffffff',
  Grey: '#8f99a5',
  Red: '#cf3434',
  Orange: '#f1873f',
  Yellow: '#f2cb3d',
  Green: '#4f9d69',
  Blue: '#3569c4',
}

// A saved material that isn't in the list, such as "PLA Silk", stays available.
export function materialChoices(saved: string) {
  if (!saved || materials.includes(saved)) return materials
  return [saved, ...materials]
}
