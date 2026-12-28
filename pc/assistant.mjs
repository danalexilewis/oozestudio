import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import fs from 'node:fs'
import path from 'node:path'
import { homeFolder } from './home.mjs'
const server = new McpServer({ name: 'oozestudio', version: '1.0.0' })
const uuid = z.string().uuid()
const project = { library: uuid, project: uuid }
const scopedUrl = process.env.PRINT_TOOL_URL
const scopedToken = process.env.PRINT_TOOL_TOKEN
if (scopedUrl && scopedToken) {
  for (const [name, inputSchema] of Object.entries({
    read_project: {},
    preview_revision: { revision: uuid },
    prepare_hook_variant: {
      revision: uuid,
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      opening: z.number(),
    },
  })) {
    server.registerTool(name, { inputSchema }, async (input) => {
      const response = await fetch(scopedUrl + '/' + name, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + scopedToken },
        body: JSON.stringify(input),
      })
      return { content: [{ type: 'text', text: await response.text() }], isError: !response.ok }
    })
  }
} else {
  const key = fs.readFileSync(path.join(homeFolder(), 'pairing-key'), 'utf8').trim()
  for (const [name, inputSchema] of Object.entries({
    projects: {},
    read: project,
    preview: { ...project, revision: uuid },
  })) {
    server.registerTool(name, { inputSchema }, async (input) => {
      const response = await fetch(
        'http://127.0.0.1:' + Number(process.env.PORT || 4178) + '/' + name,
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + key },
          body: JSON.stringify(input),
        },
      )
      return { content: [{ type: 'text', text: await response.text() }], isError: !response.ok }
    })
  }
}
await server.connect(new StdioServerTransport())
