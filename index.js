/**
 * MCP tool approval gate for DeepSeek Harness.
 *
 * Entry point and public API: wires the approval policy (policy.js) into the
 * `tools/pre-execute` hook and registers the catalog routes (routes.js).
 * Every tool whose public name matches a confirm pattern asks the user before
 * dispatch, unless it matches an exempt pattern; the default gates every MCP
 * tool (`mcp__*`) without knowing any server or individual tool name.
 */

import { registerPreExecutePolicy } from './mcp-host-adapter.js'
import { createGate, evaluatePreExecution } from './policy.js'
import { listMcpServers } from './catalog.js'
import { registerToolCatalogRoute } from './routes.js'

export {
  Config,
  DEFAULT_CONFIRM_PATTERNS,
  createGate,
  evaluatePreExecution,
  globMatch,
  isToolCovered,
} from './policy.js'
export {
  checkMcpConnectivity,
  listMcpCatalog,
  listMcpServers,
  listMcpTools,
  refreshMcpCatalog,
} from './catalog.js'
export { serverNameForTool, toolAlias } from './shared/mcp-matching.js'

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx, config) {
  registerPreExecutePolicy(ctx, async (exec, next) => {
    const decision = await next()
    // The policy fields are volatile: read their current values on every call
    // so a visual settings save takes effect without reloading the plugin.
    const serverNames = listMcpServers(ctx).map(server => server.name)
    return evaluatePreExecution(exec, decision, createGate(config ?? {}, { serverNames }))
  })

  registerToolCatalogRoute(ctx)
}
