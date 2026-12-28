// Read a synced test project and request one PC preview over the companion MCP bridge.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { fileURLToPath } from 'node:url'
const [title, filename] = process.argv.slice(2)
if (!title || !filename) throw Error('Give a synced project title and PC filename')
const client = new Client({ name: 'usage-script', version: '1.0.0' })
const args = [fileURLToPath(new URL('../../pc/assistant.mjs', import.meta.url))]
const env = { ...process.env }
await client.connect(new StdioClientTransport({ command: process.execPath, args, env }))
async function call(name, input) {
  const reply = await client.callTool({ name, arguments: input })
  if (reply.isError) throw Error(reply.content[0].text)
  return JSON.parse(reply.content[0].text)
}
try {
  const projects = (await call('projects', {})).filter((p) => p.title === title)
  if (projects.length !== 1) throw Error('Choose a unique synced title')
  const input = { library: projects[0].library, project: projects[0].id }
  const { items } = await call('read', input)
  const files = items.filter((i) => i.pc && i.name === filename)
  if (files.length !== 1) throw Error('Choose a unique PC file')
  const result = await call('preview', { ...input, revision: files[0].id })
  if (!result.output) throw Error(result.status)
  console.log('Preview ready for next sync')
} finally {
  await client.close()
}
