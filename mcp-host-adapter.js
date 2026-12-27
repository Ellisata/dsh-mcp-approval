/**
 * Adapter for DSH host internals.
 *
 * Everything this plugin assumes about DSH beyond its public plugin entry
 * points lives here. Each contract below was observed on DSH ^0.3.0-rc.4 and
 * re-verified on DSH 0.4.0-rc.1 (the same host contracts plus Cordis 4.3), and
 * may change in a future release; if it does, adjust this file (or add a
 * compatibility branch keyed on the host version) instead of touching policy
 * or UI code.
 *
 * Contracts wrapped here:
 * - Tool naming: the `mcp__` prefix (naming helpers shared with the Client
 *   live in shared/mcp-matching.js).
 * - Tool approval hook: the `tools/pre-execute` waterfall, a listener
 *   registered with `{ prepend: true }`, and decisions shaped
 *   `{ kind: 'allow' | 'ask' | ... }` (decision constants live in contracts.js).
 * - MCP manager: `list()`, transport metadata read from private
 *   `registrations` / `config.servers`, `probe()`, `restart()`,
 *   `whenSettled()`, and the status strings in MCP_SERVER_STATES.
 * - Registries: `tools.getAll(scope)` and `agents.list()`.
 * - Web routes: `ctx.inject(['webServer'])` plus
 *   `webServer.register({ kind: 'exact', path, handler })`.
 *
 * Missing or reshaped internals degrade gracefully: callers get empty lists
 * or unavailable capabilities instead of exceptions, and each swallowed error
 * is recorded through diagnostics.js.
 */

import { diagnosticsFor } from './diagnostics.js'
import { PRE_EXECUTE_ALLOW, PRE_EXECUTE_ASK, isAllowDecision } from './contracts.js'
import { MCP_TOOL_PREFIX } from './shared/mcp-matching.js'
import {
  MANAGED_SERVER_STATES,
  MCP_STATE_CONNECTED,
  RETRYABLE_MANAGED_SERVER_STATES,
} from './shared/mcp-states.js'

const SERVICE_MCP_MANAGER = 'mcpManager'
const SERVICE_TOOLS = 'tools'
const SERVICE_AGENTS = 'agents'
const SERVICE_WEB_SERVER = 'webServer'

export {
  isAllowDecision,
  MCP_STATE_CONNECTED,
  MCP_TOOL_PREFIX,
  PRE_EXECUTE_ALLOW,
  PRE_EXECUTE_ASK,
}
export const TRANSPORT_STREAMABLE_HTTP = 'streamable-http'
export const PRE_EXECUTE_EVENT = 'tools/pre-execute'
export const PRE_EXECUTE_OPTIONS = Object.freeze({ prepend: true })

export const MCP_SERVER_STATES = new Set(MANAGED_SERVER_STATES)

export const RETRYABLE_SERVER_STATES = new Set(RETRYABLE_MANAGED_SERVER_STATES)

const MANAGED_TRANSPORTS = new Set(['stdio', TRANSPORT_STREAMABLE_HTTP])

/** Read a cordis service without letting a reload/throw break the caller. */
export function readService(ctx, name) {
  try {
    return ctx?.get?.(name)
  } catch (error) {
    diagnosticsFor(ctx).record('read-service', error, `service=${name}`)
    return undefined
  }
}

/** Normalize a DSH MCP server status object to a known state string. */
export function serverState(status) {
  const state = status !== null && typeof status === 'object' ? status.state : undefined
  return typeof state === 'string' && MCP_SERVER_STATES.has(state) ? state : 'unknown'
}

export function isConnectedServerState(state) {
  return state === MCP_STATE_CONNECTED
}

export function isRetryableServerState(state) {
  return RETRYABLE_SERVER_STATES.has(state)
}

/** The MCP manager when it exposes the listing API this plugin relies on. */
export function readMcpManager(ctx) {
  const manager = readService(ctx, SERVICE_MCP_MANAGER)
  return manager !== undefined && typeof manager.list === 'function' ? manager : undefined
}

/** The raw `mcpManager` service when present, without shape checks. */
export function readMcpService(ctx) {
  return readService(ctx, SERVICE_MCP_MANAGER)
}

/** Managed server views from `mcpManager.list()`, or [] when unavailable. */
export function readServerViews(ctx) {
  const manager = readMcpManager(ctx)
  if (manager === undefined) return []
  try {
    const views = manager.list()
    return Array.isArray(views) ? views : []
  } catch (error) {
    // The optional manager may be unavailable or between reloads.
    diagnosticsFor(ctx).record('mcp-manager.list', error)
    return []
  }
}

/**
 * Read a managed server's transport without trusting the status registry alone.
 * Both configured and plugin-registered servers are supported. Missing or
 * reshaped metadata returns undefined, which disables active verification for
 * that server and leaves DSH's status untouched.
 */
export function serverTransport(manager, name, owner = manager) {
  try {
    const entry = manager?.registrations?.get?.(name)
    if (MANAGED_TRANSPORTS.has(entry?.transport)) return entry.transport
  } catch (error) {
    // Registered entries are private manager implementation details.
    diagnosticsFor(owner).record('mcp-manager.transport', error, `server=${name}`)
  }
  try {
    const entries = manager?.config?.servers?.get?.()
    const entry = entries !== null && typeof entries === 'object' ? entries[name] : undefined
    if (MANAGED_TRANSPORTS.has(entry?.transport)) return entry.transport
  } catch (error) {
    // Config may be between reloads.
    diagnosticsFor(owner).record('mcp-manager.transport', error, `server=${name}`)
  }
  return undefined
}

export function isStreamableHttpTransport(manager, name, owner = manager) {
  return serverTransport(manager, name, owner) === TRANSPORT_STREAMABLE_HTTP
}

export function canProbe(manager) {
  return manager !== undefined && typeof manager.probe === 'function'
}

/** Run DSH's bounded probe (a separate temporary MCP session). */
export function probeMcpServer(manager, name, options) {
  return manager.probe(name, options)
}

export function canRestart(manager) {
  return manager !== undefined && typeof manager.restart === 'function'
}

export function restartMcpServer(manager, name) {
  return manager.restart(name)
}

export function canWaitForSettled(manager) {
  return manager !== undefined && typeof manager.whenSettled === 'function'
}

export function waitForSettled(manager, signal) {
  return manager.whenSettled(signal)
}

/** Tool definitions visible to the root or an agent scope, or [] on failure. */
export function readToolDefinitions(ctx, scope) {
  const tools = readService(ctx, SERVICE_TOOLS)
  if (tools === undefined || typeof tools.getAll !== 'function') return []
  try {
    return Array.from(tools.getAll(scope) ?? [])
  } catch (error) {
    // A tool root or agent scope can be between reloads; skip that view.
    diagnosticsFor(ctx).record('tools.getAll', error, `scope=${scope === undefined ? 'global' : 'agent'}`)
    return []
  }
}

/** Agent scopes from the optional agents registry, or [] when unavailable. */
export function readAgentScopes(ctx) {
  const agents = readService(ctx, SERVICE_AGENTS)
  if (agents === undefined || typeof agents.list !== 'function') return []
  try {
    return Array.from(agents.list() ?? [])
  } catch (error) {
    // The optional agent registry may be between reloads.
    diagnosticsFor(ctx).record('agents.list', error)
    return []
  }
}

/** Whether a name follows DSH's public MCP tool naming convention. */
export function isMcpToolName(name) {
  return typeof name === 'string' && name.startsWith(MCP_TOOL_PREFIX)
}

/**
 * Register a `tools/pre-execute` waterfall listener that runs before other
 * policy listeners and can replace their computed decision.
 */
export function registerPreExecutePolicy(ctx, handler) {
  ctx.on(PRE_EXECUTE_EVENT, handler, PRE_EXECUTE_OPTIONS)
}

/**
 * Wait for DSH's Web host to be available, then expose the server and its
 * effect scope. Unavailable host shapes are recorded instead of thrown.
 */
export function injectWebServer(ctx, callback) {
  if (typeof ctx.inject !== 'function') {
    diagnosticsFor(ctx).record('web-server.inject', new Error('ctx.inject is not available'))
    return
  }
  ctx.inject([SERVICE_WEB_SERVER], (webCtx) => {
    const webServer = webCtx.webServer ?? readService(webCtx, SERVICE_WEB_SERVER)
    if (webServer === undefined || typeof webServer.register !== 'function') {
      diagnosticsFor(ctx).record('web-server.register', new Error('webServer.register is not available'))
      return
    }
    callback({ webServer, webCtx })
  })
}

/** Register an exact web route whose lifetime follows the plugin effect scope. */
export function registerExactRoute(webCtx, webServer, { path, handler }, label) {
  webCtx.effect(() => webServer.register({ kind: 'exact', path, handler }), label)
}
