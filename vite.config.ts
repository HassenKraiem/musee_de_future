import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Dev only: `curl localhost:5173` gets the terminal version, like the Vercel middleware in production. */
function terminal(): Plugin {
  return {
    name: 'musee-terminal',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use(async (req, res, next) => {
        try {
          const { handleTerminal } = await server.ssrLoadModule('/terminal/handler.ts')
          const chunks: Buffer[] = []
          if (req.method === 'POST') for await (const c of req) chunks.push(c as Buffer)
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          })
          const response: Response | null = await handleTerminal(request, env)
          if (!response) return next()
          res.writeHead(response.status, Object.fromEntries(response.headers))
          if (response.body) for await (const chunk of response.body) res.write(chunk)
          res.end()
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
