/**
 * MCP catalog: managed server roster, visible tools, connectivity checks, and
 * bounded reconnect recovery. Host-specific contracts are accessed only through
 * mcp-host-adapter.js.
 */

import { diagnosticsFor } from './diagnostics.js'
import { serverNameForTool } from './shared/mcp-matching.js'
import {
  MCP_STATE_CONNECTED,
  canProbe,
  canRestart,
  canWaitForSettled,
  isConnectedServerState,
  isMcpToolName,
  isRetryableServerState,
  isStreamableHttpTransport,
  probeMcpServer,
  readAgentScopes,
  readMcpService,
  readServerViews,
  readToolDefinitions,
  restartMcpServer,
  serverState,
  waitForSettled,
} from './mcp-host-adapter.js'

const DEFAULT_RECOVERY_TIMEOUT_MS = 5000
const CONNECTIVITY_PROBE_TIMEOUT_MS = 3000

function previewDescription(description) {
  if (typeof description !== 'string') return ''
  const text = description.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 220 ? `${text.slice(0, 217)}...` : text
}

/**
 * List the MCP servers managed by DSH's MCP manager, in manager order.
 * Removed entries retained only for cleanup are not configured servers and are omitted.
 * The manager's connection status is the source of truth for whether a server is online.
 */
export function listMcpServers(ctx, unreachable) {
  const views = readServerViews(ctx)
  const seen = new Set()
  const servers = []
  for (const view of views) {
    if (view === null || typeof view !== 'object' || typeof view.name !== 'string' || view.name === '') continue
    if (view.configured === false || seen.has(view.name)) continue
    seen.add(view.name)
    const managerState = serverState(view.status)
    const state = isConnectedServerState(managerState) && unreachable?.get(view.name) === false
      ? 'unreachable'
      : managerState
    servers.push({
      name: view.name,
      state,
      online: isConnectedServerState(state),
      configured: true,
      source: 'managed',
    })
  }
  return servers
}

/**
 * DSH's mcp-client marks a server connected after its initial handshake. For
 * Streamable HTTP an idle connection gets no close event when the remote
 * process stops, so mcpManager.list() can keep reporting connected. Verify
 * those servers with DSH's own bounded probe (which opens a separate session
 * and never alters the live instance). A failed probe is retained as a false
 * marker in `unreachable`; a successful probe removes it.
 *
 * Stdio servers are deliberately not probed: the child exit already closes
 * their transport and probing would spawn an extra server process. Servers
 * whose transport cannot be determined are also left to DSH's own status.
 * Probe errors (for example, a configuration change in progress) are
 * inconclusive and never overwrite the previous marker.
 */
export async function checkMcpConnectivity(ctx, unreachable, options = {}) {
  if (!(unreachable instanceof Map)) return unreachable
  const manager = readMcpService(ctx)
  if (!canProbe(manager)) {
    unreachable.clear()
    return unreachable
  }

  const targets = new Map()
  for (const view of readServerViews(ctx)) {
    if (view === null || typeof view !== 'object' || typeof view.name !== 'string' || view.name === '') continue
    if (view.configured === false || targets.has(view.name)) continue
    if (isConnectedServerState(serverState(view.status)) && isStreamableHttpTransport(manager, view.name, ctx)) {
      targets.set(view.name, view)
    } else {
      unreachable.delete(view.name)
    }
  }
  for (const name of [...unreachable.keys()]) {
    if (!targets.has(name)) unreachable.delete(name)
  }

  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
    ? options.timeoutMs
    : CONNECTIVITY_PROBE_TIMEOUT_MS
  await Promise.all([...targets.keys()].map(async (name) => {
    try {
      const result = await probeMcpServer(manager, name, { timeoutMs, maxPages: 1, maxToolNames: 1 })
      const current = readServerViews(ctx).find(view => view?.name === name)
      if (!current || current.configured === false || !isConnectedServerState(serverState(current.status))
        || !isStreamableHttpTransport(manager, name, ctx)) {
        unreachable.delete(name)
        return
      }
      if (result?.ok === true) unreachable.delete(name)
      else unreachable.set(name, false)
    } catch (error) {
      // Inconclusive: a server may be changing configuration, or the manager
      // may be restarting it. Keep the last known probe result.
      diagnosticsFor(ctx).record('mcp-probe', error, `server=${name}`)
    }
  }))
  return unreachable
}

/** Collect the MCP tools currently visible globally or to any live agent. */
export function listMcpTools(ctx, serverNames) {
  const found = new Map()
  const collect = (scope) => {
    for (const definition of readToolDefinitions(ctx, scope)) {
      if (isMcpToolName(definition?.name)) {
        found.set(definition.name, previewDescription(definition.description))
      }
    }
  }
  collect(undefined)
  for (const agent of readAgentScopes(ctx)) collect(agent)
  const knownServers = Array.isArray(serverNames)
    ? serverNames
    : listMcpServers(ctx).map(server => server.name)
  return [...found.entries()]
    .map(([name, description]) => ({
      name,
      description,
      server: serverNameForTool(name, knownServers),
    }))
    .sort((left, right) => left.name.localeCompare(right.name))
}

/**
 * Build the catalog shown by the configuration page: managed servers (online
 * and offline) plus every visible MCP tool attributed to a server. When no
 * manager is present, static mcp-client tools still produce discovered server
 * entries so their approval settings remain reachable.
 */
export function listMcpCatalog(ctx, unreachable) {
  const servers = listMcpServers(ctx, unreachable)
  const tools = listMcpTools(ctx, servers.map(server => server.name))
  const known = new Set(servers.map(server => server.name))
  for (const tool of tools) {
    if (typeof tool.server !== 'string' || tool.server === '') tool.server = 'unknown'
    if (known.has(tool.server)) continue
    known.add(tool.server)
    servers.push({
      name: tool.server,
      state: MCP_STATE_CONNECTED,
      online: true,
      configured: false,
      source: 'tools',
    })
  }
  return { servers, tools }
}

/**
 * Refresh the catalog and give servers that exhausted their reconnect budget a
 * fresh attempt. DSH's mcp-client stops reconnecting once it reaches `failed`;
 * merely reading `mcpManager.list()` cannot discover that the endpoint is back.
 * Failed, closed, and reconnecting managed entries are restarted: a reconnecting
 * instance may be sitting on a long backoff or a stale retry timer even though
 * the endpoint is reachable again. Disabled, connected, already connecting, and
 * credential/authorization-waiting servers are left untouched. Waiting for the
 * first connection attempt is bounded by timeoutMs.
 */
export async function refreshMcpCatalog(ctx, options = {}) {
  const manager = readMcpService(ctx)
  if (canRestart(manager)) {
    let restarted = false
    for (const view of readServerViews(ctx)) {
      if (view === null || typeof view !== 'object' || typeof view.name !== 'string' || view.name === '') continue
      if (view.configured === false || !isRetryableServerState(serverState(view.status))) continue
      try {
        await restartMcpServer(manager, view.name)
        restarted = true
      } catch (error) {
        // A server with incomplete cleanup (or one removed during the loop)
        // stays in its current state; refresh the rest of the roster.
        diagnosticsFor(ctx).record('mcp-restart', error, `server=${view.name}`)
      }
    }
    if (restarted && canWaitForSettled(manager)) {
      const timeoutMs = Number.isFinite(options.timeoutMs)
        ? Math.max(0, options.timeoutMs)
        : DEFAULT_RECOVERY_TIMEOUT_MS
      // AbortSignal.timeout() uses an unref'd timer, so a pending settlement
      // could stall forever when nothing else keeps the event loop alive
      // (e.g. under node --test). A ref'd timer guarantees the abort fires.
      const controller = new AbortController()
      let timer
      try {
        if (timeoutMs > 0) timer = setTimeout(() => controller.abort(), timeoutMs)
        else controller.abort()
        await waitForSettled(manager, controller.signal)
      } catch (error) {
        // A timed-out or interrupted wait still returns the latest observable
        // statuses below; it never hides the catalog itself.
        diagnosticsFor(ctx).record('mcp-settle', error)
      } finally {
        clearTimeout(timer)
      }
    }
  }
  return listMcpCatalog(ctx)
}
