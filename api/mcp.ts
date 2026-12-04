// MCP endpoint (Streamable HTTP, stateless): https://<site>/api/mcp — see README « Serveur MCP ».
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { guideHtml } from '../mcp/guide.js'
import { createMcpServer } from '../mcp/server.js'
import { clientId, rateLimited } from '../mcp/security.js'

// Node.js runtime: the Edge bundler cannot load the MCP SDK's subpath modules.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

async function handler(request: Request): Promise<Response> {
  const env = process.env as Record<string, string | undefined>
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  // A browser opening the endpoint gets the « plug your AI in » guide; other GETs get a short JSON description.
  if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html'))
    return new Response(guideHtml(new URL(request.url).origin), { headers: { ...CORS, 'Content-Type': 'text/html; charset=utf-8' } })
  if (request.method === 'GET' && !request.headers.get('accept')?.includes('text/event-stream'))
    return json(200, { name: 'Musée des Futurs — serveur MCP', transport: 'streamable-http', endpoint: new URL(request.url).pathname, docs: 'Voir le README du projet' })

  // Optional private mode: set MCP_TOKEN on Vercel to require "Authorization: Bearer <token>".
  if (env.MCP_TOKEN && request.headers.get('authorization') !== `Bearer ${env.MCP_TOKEN}`)
    return json(401, { jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null })

  const client = clientId(request)
  if (rateLimited(`mcp:${client}`, 120, 60 * 1000))
    return json(429, { jsonrpc: '2.0', error: { code: -32000, message: 'Too many requests' }, id: null })

  const server = createMcpServer(env, client)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  const response = await transport.handleRequest(request)
  const headers = new Headers(response.headers)
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v)
  return new Response(response.body, { status: response.status, headers })
}

// Web-standard handlers on the Node.js runtime.
export const GET = handler
export const POST = handler
export const DELETE = handler
export const OPTIONS = handler
