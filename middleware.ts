// Vercel Routing Middleware: terminal clients (curl, wget…) get the text version of the museum,
// browsers fall through to the normal Vite site. See terminal/handler.ts.
import { handleTerminal } from './terminal/handler.js'

export const config = {
  // Page paths only: built assets, public media and the API (MCP server, AI curator) are served untouched.
  matcher: ['/((?!api/|assets/|images/|scenes/|cinematics/|favicon).*)'],
}

// Same as `next()` from @vercel/functions, inlined: that package's entry pulls Node-only modules into the Edge bundle.
const next = () => new Response(null, { headers: { 'x-middleware-next': '1' } })

export default async function middleware(request: Request) {
  try {
    return (await handleTerminal(request, process.env)) ?? next()
  } catch (e) {
    // Never take the site down: on any terminal-version error, serve the normal page.
    console.error(e)
    return next()
  }
}
