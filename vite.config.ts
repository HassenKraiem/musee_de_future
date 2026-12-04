import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

async function toRequest(req: IncomingMessage) {
  const chunks: Buffer[] = []
  if (req.method === 'POST') for await (const c of req) chunks.push(c as Buffer)
  return new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  })
}

async function send(res: ServerResponse, response: Response) {
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) for await (const chunk of response.body) res.write(chunk)
  res.end()
}

/** Dev only: `curl localhost:5173` gets the terminal version and /api/* runs the API functions, like Vercel in production. */
function terminal(): Plugin {
  return {
    name: 'musee-terminal',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      // Same env as Vercel for the API functions (MCP server, AI curator).
      Object.assign(process.env, env)
      server.middlewares.use(async (req, res, next) => {
        try {
          const api = req.url?.match(/^\/api\/(mcp|ask)(?:[/?]|$)/)
          if (api) {
            const { default: handler } = await server.ssrLoadModule(`/api/${api[1]}.ts`)
            return await send(res, await handler(await toRequest(req)))
          }
          const { handleTerminal } = await server.ssrLoadModule('/terminal/handler.ts')
          const response: Response | null = await handleTerminal(await toRequest(req), env)
          if (!response) return next()
          await send(res, response)
        } catch (err) {
          next(err)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), terminal()],
})
