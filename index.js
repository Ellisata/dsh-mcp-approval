/**
 * MCP tool approval gate.
 *
 * Every tool whose public name matches a confirm pattern asks the user before
 * dispatch, unless it matches an exempt pattern. The defaults gate every MCP
 * tool (`mcp__*`) without knowing any server, gateway, or individual tool name.
 */

import Schema from '@deepseek-ai/schemastery'

export const DEFAULT_CONFIRM_PATTERNS = Object.freeze(['mcp__*'])

export const Config = Schema.object({
  confirmPatterns: Schema.array(Schema.string().min(1))
    .default([...DEFAULT_CONFIRM_PATTERNS])
    .description('Tool-name glob patterns that require approval. Supports * and ?. Accepts both displayed single-underscore aliases and real double-underscore names. Defaults to every MCP tool.')
    .volatile(),
  exemptPatterns: Schema.array(Schema.string().min(1))
    .default([])
    .description('Tool-name glob patterns exempted from approval. Accepts both displayed aliases and real names. Evaluated after confirmPatterns; use only for tools you trust.')
    .volatile(),
  toolOverrides: Schema.array(Schema.object({
    name: Schema.string().min(1).required(),
    mode: Schema.union(['ask', 'allow']).required(),
  }))
    .default([])
    .description('Per-tool decisions that take precedence over patterns. ask requires approval; allow exempts the tool.')
    .volatile(),
})

/**
 * Match a whole tool name against a simple `*` / `?` glob.
 * `*` matches any run of characters (including none); `?` matches one character.
 * @param {string} pattern
 * @param {string} value
 */
export function globMatch(pattern, value) {
  let p = 0
  let v = 0
  let star = -1
  let starValue = 0

  while (v < value.length) {
    if (p < pattern.length && (pattern[p] === '?' || pattern[p] === value[v])) {
      p++
      v++
    } else if (p < pattern.length && pattern[p] === '*') {
      star = p++
      starValue = v
    } else if (star !== -1) {
      p = star + 1
      v = ++starValue
    } else {
      return false
    }
  }
  while (p < pattern.length && pattern[p] === '*') p++
  return p === pattern.length
}

function currentValue(value, fallback) {
  const current = value !== null && typeof value === 'object' && typeof value.get === 'function'
    ? value.get()
    : value
  return current ?? fallback
}

/**
 * @param {Partial<{confirmPatterns: string[], exemptPatterns: string[], toolOverrides: {name: string, mode: 'ask' | 'allow'}[]}>} [config]
 * @param {{serverNames?: string[]}} [options] Known managed server names, used to derive display aliases.
 */
export function createGate(config = {}, options = {}) {
  const confirmPatterns = currentValue(config.confirmPatterns, DEFAULT_CONFIRM_PATTERNS)
  const exemptPatterns = currentValue(config.exemptPatterns, [])
  const toolOverrides = currentValue(config.toolOverrides, [])
  const serverNames = Array.isArray(options?.serverNames)
    ? [...new Set(options.serverNames.filter(name => typeof name === 'string' && name !== ''))]
    : []
  return {
    confirmPatterns: [...confirmPatterns],
    exemptPatterns: [...exemptPatterns],
    toolOverrides: new Map(toolOverrides.map(entry => [entry.name, entry.mode])),
    serverNames,
  }
}

export function isToolCovered(name, gate) {
  const override = gate.toolOverrides.get(name)
  if (override !== undefined) return override === 'ask'
  const names = [name]
  const alias = toolAlias(name, gate.serverNames ?? [])
  if (alias !== name) names.push(alias)
  const matches = patterns => patterns.some(pattern => names.some(candidate => globMatch(pattern, candidate)))
  return matches(gate.confirmPatterns) && !matches(gate.exemptPatterns)
}

const SUMMARY_FIELDS = [
  'method', 'path', 'protocol', 'protocolName', 'jobId',
  'fileName', 'code', 'name', 'id',
]
const SUMMARY_COLLECTIONS = ['items', 'ids']
const MAX_SUMMARY_VALUE = 48
const MAX_SUMMARY_LENGTH = 180

function shortenScalar(value) {
  let text = typeof value === 'string' ? value : String(value)
  text = text.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim()
  return text.length > MAX_SUMMARY_VALUE ? `${text.slice(0, MAX_SUMMARY_VALUE - 3)}...` : text
}

/** Show a bounded target summary without serializing the whole argument object. */
function summarizeArguments(args) {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) return ''
  const parts = []
  for (const field of SUMMARY_FIELDS) {
    if (parts.length >= 5) break
    const value = args[field]
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      const text = shortenScalar(value)
      if (text !== '') parts.push(`${field}=${text}`)
    }
  }
  for (const field of SUMMARY_COLLECTIONS) {
    if (parts.length >= 5) break
    const value = args[field]
    if (Array.isArray(value) && value.length > 0) parts.push(`${field}[${value.length}]`)
  }
  const summary = parts.join(', ')
  return summary.length > MAX_SUMMARY_LENGTH ? `${summary.slice(0, MAX_SUMMARY_LENGTH - 3)}...` : summary
}

function buildAsk(exec) {
  const summary = summarizeArguments(exec.arguments)
  const targetEn = summary === '' ? '' : ` (${summary})`
  const targetZh = summary === '' ? '' : `（${summary}）`
  // `reason` is persisted in the approval audit log: keep it free of arguments.
  return {
    kind: 'ask',
    reason: `MCP tool requires user approval: ${exec.name}`,
    displayReason: {
      en: `Allow MCP tool "${exec.name}"${targetEn}?`,
      zh: `是否允许调用 MCP 工具「${exec.name}」${targetZh}？`,
    },
  }
}

/**
 * Apply this plugin's policy to an already-computed waterfall decision.
 * Existing deny, cancel, and ask decisions are returned unchanged.
 */
export function evaluatePreExecution(exec, decision, gate) {
  if (decision.kind !== 'allow' || !isToolCovered(exec.name, gate)) return decision
  return buildAsk(exec)
}

const TOOL_CATALOG_PATH = '/dsh-mcp-approval/tools'
const REFRESH_CATALOG_PATH = '/dsh-mcp-approval/refresh'
const RETRYABLE_SERVER_STATES = new Set(['failed', 'closed', 'reconnecting'])
const DEFAULT_RECOVERY_TIMEOUT_MS = 5000
const CONNECTIVITY_CHECK_INTERVAL_MS = 10_000
const CONNECTIVITY_PROBE_TIMEOUT_MS = 3000

function previewDescription(description) {
  if (typeof description !== 'string') return ''
  const text = description.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return text.length > 220 ? `${text.slice(0, 217)}...` : text
}

const MCP_SERVER_STATES = new Set([
  'connected', 'connecting', 'reconnecting', 'waiting-credentials',
  'waiting-authorization', 'disabled', 'failed', 'closed',
])

function serverState(status) {
  const state = status !== null && typeof status === 'object' ? status.state : undefined
  return typeof state === 'string' && MCP_SERVER_STATES.has(state) ? state : 'unknown'
}

function readServerViews(ctx) {
  try {
    const manager = ctx.get?.('mcpManager')
    if (manager === undefined || typeof manager.list !== 'function') return []
    const views = manager.list()
    return Array.isArray(views) ? views : []
  } catch {
    // The optional manager may be unavailable or between reloads.
    return []
  }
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
    const state = managerState === 'connected' && unreachable?.get(view.name) === false
      ? 'unreachable'
      : managerState
    servers.push({
      name: view.name,
      state,
      online: state === 'connected',
      configured: true,
      source: 'managed',
    })
  }
  return servers
}

/**
 * Read a managed server's transport without trusting the status registry alone.
 * Both configured and plugin-registered servers are supported. This is only a
 * read; missing or reshaped metadata simply disables active verification for
 * that server and leaves DSH's status untouched.
 */
function serverTransport(manager, name) {
  try {
    const entry = manager.registrations?.get?.(name)
    if (entry?.transport === 'stdio' || entry?.transport === 'streamable-http') return entry.transport
  } catch {
    // Registered entries are private manager implementation details.
  }
  try {
    const entries = manager.config?.servers?.get?.()
    const entry = entries !== null && typeof entries === 'object' ? entries[name] : undefined
    if (entry?.transport === 'stdio' || entry?.transport === 'streamable-http') return entry.transport
  } catch {
    // Config may be between reloads.
  }
  return undefined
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
  let manager
  try {
    manager = ctx.get?.('mcpManager')
  } catch {
    manager = undefined
  }
  if (manager === undefined || typeof manager.probe !== 'function') {
    unreachable.clear()
    return unreachable
  }

  const targets = new Map()
  for (const view of readServerViews(ctx)) {
    if (view === null || typeof view !== 'object' || typeof view.name !== 'string' || view.name === '') continue
    if (view.configured === false || targets.has(view.name)) continue
    if (serverState(view.status) === 'connected' && serverTransport(manager, view.name) === 'streamable-http') {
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
      const result = await manager.probe(name, { timeoutMs, maxPages: 1, maxToolNames: 1 })
      const current = readServerViews(ctx).find(view => view?.name === name)
      if (!current || current.configured === false || serverState(current.status) !== 'connected'
        || serverTransport(manager, name) !== 'streamable-http') {
        unreachable.delete(name)
        return
      }
      if (result?.ok === true) unreachable.delete(name)
      else unreachable.set(name, false)
    } catch {
      // Inconclusive: a server may be changing configuration, or the manager
      // may be restarting it. Keep the last known probe result.
    }
  }))
  return unreachable
}

/**
 * Attribute a public MCP tool name to its server.
 * DSH's mcp-client prefixes every name with `mcp__<serverName>__` before
 * normalization, so matching known names (longest first) also handles tool names
 * that were truncated or had characters replaced. Without manager metadata,
 * fall back to the first server segment.
 * @param {string} name
 * @param {string[]} serverNames
 */
export function serverNameForTool(name, serverNames = []) {
  if (typeof name !== 'string' || !name.startsWith('mcp__')) return null
  let matched = null
  for (const server of serverNames) {
    if (typeof server !== 'string' || server === '') continue
    if (name.startsWith(`mcp__${server}__`) && (matched === null || server.length > matched.length)) {
      matched = server
    }
  }
  if (matched !== null) return matched
  const rest = name.slice('mcp__'.length)
  const separator = rest.indexOf('__')
  if (separator > 0) return rest.slice(0, separator)
  return rest === '' ? null : rest
}

/**
 * The single-underscore name shown in the configuration page. Pattern rules
 * accept both this alias and the real DSH tool name. With managed server names
 * present, the longest matching server prefix resolves ambiguous names that
 * themselves contain double underscores.
 * @param {string} name
 * @param {string[]} serverNames
 */
export function toolAlias(name, serverNames = []) {
  if (typeof name !== 'string' || !name.startsWith('mcp__')) return name
  const server = serverNameForTool(name, serverNames)
  if (server !== null) {
    const prefix = `mcp__${server}__`
    if (name.startsWith(prefix)) return `mcp_${server}_${name.slice(prefix.length)}`
  }
  return `mcp_${name.slice('mcp__'.length)}`
}

/** Collect the MCP tools currently visible globally or to any live agent. */
export function listMcpTools(ctx, serverNames) {
  const tools = ctx.get?.('tools')
  if (tools === undefined || typeof tools.getAll !== 'function') return []
  const found = new Map()
  const collect = (scope) => {
    try {
      for (const definition of tools.getAll(scope)) {
        if (typeof definition?.name === 'string' && definition.name.startsWith('mcp__')) {
          found.set(definition.name, previewDescription(definition.description))
        }
      }
    } catch {
      // A tool root or agent scope can be between reloads; skip that view.
    }
  }
  collect(undefined)
  try {
    const agents = ctx.get?.('agents')
    if (agents !== undefined && typeof agents.list === 'function') {
      for (const agent of agents.list()) collect(agent)
    }
  } catch {
    // The optional agent registry may be between reloads.
  }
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
      state: 'connected',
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
  let manager
  try {
    manager = ctx.get?.('mcpManager')
  } catch {
    manager = undefined
  }
  if (manager !== undefined && typeof manager.restart === 'function') {
    let restarted = false
    for (const view of readServerViews(ctx)) {
      if (view === null || typeof view !== 'object' || typeof view.name !== 'string' || view.name === '') continue
      if (view.configured === false || !RETRYABLE_SERVER_STATES.has(serverState(view.status))) continue
      try {
        await manager.restart(view.name)
        restarted = true
      } catch {
        // A server with incomplete cleanup (or one removed during the loop)
        // stays in its current state; refresh the rest of the roster.
      }
    }
    if (restarted && typeof manager.whenSettled === 'function') {
      const timeoutMs = Number.isFinite(options.timeoutMs)
        ? Math.max(0, options.timeoutMs)
        : DEFAULT_RECOVERY_TIMEOUT_MS
      try {
        const signal = timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : AbortSignal.abort()
        await manager.whenSettled(signal)
      } catch {
        // A timed-out or interrupted wait still returns the latest observable
        // statuses below; it never hides the catalog itself.
      }
    }
  }
  return listMcpCatalog(ctx)
}

function writeJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

function registerToolCatalogRoute(ctx) {
  // webServer can become available after this plugin activates, especially
  // during a live reload. Inject it instead of sampling ctx.get() only once.
  if (typeof ctx.inject !== 'function') return
  ctx.inject(['webServer'], (webCtx) => {
    const webServer = webCtx.webServer ?? webCtx.get?.('webServer')
    if (webServer === undefined || typeof webServer.register !== 'function') return
    const unreachable = new Map()
    let lastConnectivityCheck = 0
    let pendingConnectivityCheck
    async function verifyConnectivity(force = false) {
      if (pendingConnectivityCheck !== null && pendingConnectivityCheck !== undefined) {
        await pendingConnectivityCheck
      }
      if (!force && Date.now() - lastConnectivityCheck < CONNECTIVITY_CHECK_INTERVAL_MS) return
      if (force) unreachable.clear()
      const pending = checkMcpConnectivity(ctx, unreachable)
        .catch(() => {})
        .finally(() => {
          lastConnectivityCheck = Date.now()
          if (pendingConnectivityCheck === pending) pendingConnectivityCheck = undefined
        })
      pendingConnectivityCheck = pending
      await pending
    }
    webCtx.effect(() => webServer.register({
      kind: 'exact',
      path: TOOL_CATALOG_PATH,
      async handler(req, res) {
        if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
          writeJson(res, 405, {
            ok: false,
            error: { code: 'method-not-allowed', message: 'Use GET for the tool catalog.' },
          }, { allow: 'GET' })
          return
        }
        try {
          await verifyConnectivity()
          const catalog = listMcpCatalog(ctx, unreachable)
          writeJson(res, 200, { ok: true, servers: catalog.servers, tools: catalog.tools })
        } catch {
          writeJson(res, 500, {
            ok: false,
            error: { code: 'tool-catalog-failed', message: 'Could not read the MCP tool catalog.' },
          })
        }
      },
    }), 'dsh-mcp-approval: tool catalog route')
    webCtx.effect(() => webServer.register({
      kind: 'exact',
      path: REFRESH_CATALOG_PATH,
      async handler(req, res) {
        if ((req.method ?? '').toUpperCase() !== 'POST') {
          writeJson(res, 405, {
            ok: false,
            error: { code: 'method-not-allowed', message: 'Use POST to refresh the tool catalog.' },
          }, { allow: 'POST' })
          return
        }
        try {
          await refreshMcpCatalog(ctx)
          await verifyConnectivity(true)
          const catalog = listMcpCatalog(ctx, unreachable)
          writeJson(res, 200, { ok: true, servers: catalog.servers, tools: catalog.tools })
        } catch {
          writeJson(res, 500, {
            ok: false,
            error: { code: 'catalog-refresh-failed', message: 'Could not refresh the MCP server and tool catalog.' },
          })
        }
      },
    }), 'dsh-mcp-approval: catalog refresh route')
  })
}

/** @param {import('@deepseek-ai/cordis').Context} ctx */
export function apply(ctx, config) {
  ctx.on('tools/pre-execute', async (exec, next) => {
    const decision = await next()
    // The policy fields are volatile: read their current values on every call
    // so a visual settings save takes effect without reloading the plugin.
    const serverNames = listMcpServers(ctx).map(server => server.name)
    return evaluatePreExecution(exec, decision, createGate(config ?? {}, { serverNames }))
  }, { prepend: true })

  registerToolCatalogRoute(ctx)
}
