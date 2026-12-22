// Re-exports the shared implementation in shared/mcp-matching.js (bundled by
// esbuild), so the client preview cannot drift from the Host policy.

import { toolAlias } from '../../shared/mcp-matching.js'

export {
  globMatch,
  overrideMode,
  patternMode,
  serverNameForTool as inferServerName,
} from '../../shared/mcp-matching.js'

export function toolDisplayName(name, server) {
  if (typeof name !== 'string') return ''
  return toolAlias(name, typeof server === 'string' && server !== '' ? [server] : [])
}
