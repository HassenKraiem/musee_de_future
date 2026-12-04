// Vercel Routing Middleware: terminal clients (curl, wget…) get the text version of the museum,
// browsers fall through to the normal Vite site. See terminal/handler.ts.
import { next } from '@vercel/functions'
import { handleTerminal } from './terminal/handler'

export const config = {
  // Page paths only: built assets, public media and the API (MCP server, AI curator) are served untouched.
  matcher: ['/((?!api/|assets/|images/|scenes/|cinematics/|favicon).*)'],
}

export default async function middleware(request: Request) {
  return (await handleTerminal(request, process.env)) ?? next()
}
