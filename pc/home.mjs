import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Where this PC keeps keys, chats and results. The app was called Print Library at first,
// so a folder saved under that name is still used.
export function homeFolder() {
  if (process.env.PRINT_HOME) return process.env.PRINT_HOME
  const earlier = path.join(os.homedir(), '.print-library')
  if (fs.existsSync(earlier)) return earlier
  return path.join(os.homedir(), '.oozestudio')
}
