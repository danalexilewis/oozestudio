const releases = 'https://api.github.com/repos/danalexilewis/oozestudio/releases/latest'
export const downloads = 'https://github.com/danalexilewis/oozestudio/releases/latest'

function numbers(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!match) return
  return match.slice(1).map(Number)
}

export function isNewer(found, current) {
  const a = numbers(found)
  const b = numbers(current)
  if (!a || !b) return false
  for (const place of [0, 1, 2]) {
    if (a[place] !== b[place]) return a[place] > b[place]
  }
  return false
}

export async function latestVersion() {
  const response = await fetch(releases, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Oozestudio' },
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw Error('GitHub answered ' + response.status)
  const { tag_name: tag } = await response.json()
  if (!numbers(tag)) throw Error('The release has an unexpected name.')
  return tag.replace(/^v/, '')
}
