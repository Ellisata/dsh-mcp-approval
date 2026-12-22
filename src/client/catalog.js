import { SERVER_EMPTY_HINT, SERVER_STATE_META } from './constants.js'
import { inferServerName, overrideMode, patternMode, toolDisplayName } from './matching.js'

export function normalizeServerState(state) {
  return typeof state === 'string' && Object.prototype.hasOwnProperty.call(SERVER_STATE_META, state)
    ? state
    : 'unknown'
}

export function serverMeta(state) {
  return SERVER_STATE_META[normalizeServerState(state)]
}

export function serverEmptyHint(state) {
  return SERVER_EMPTY_HINT[normalizeServerState(state)]
}

export function normalizeStrings(value) {
  if (!Array.isArray(value)) return []
  return value.filter(item => typeof item === 'string' && item.length > 0)
}

export function normalizeOverrides(value) {
  if (!Array.isArray(value)) return []
  const map = new Map()
  for (const entry of value) {
    if (entry && typeof entry.name === 'string' && entry.name !== ''
      && (entry.mode === 'ask' || entry.mode === 'allow')) {
      map.set(entry.name, entry.mode)
    }
  }
  return [...map.entries()]
    .map(([name, mode]) => ({ name, mode }))
    .sort((left, right) => left.name.localeCompare(right.name))
}

export function normalizeTools(value, knownServerNames = []) {
  if (!Array.isArray(value)) return []
  const found = new Map()
  for (const entry of value) {
    if (entry && typeof entry.name === 'string' && entry.name.startsWith('mcp__')) {
      const explicit = typeof entry.server === 'string' && entry.server !== '' ? entry.server : null
      found.set(entry.name, {
        name: entry.name,
        description: typeof entry.description === 'string' ? entry.description : '',
        server: explicit || inferServerName(entry.name, knownServerNames),
      })
    }
  }
  return [...found.values()].sort((left, right) => left.name.localeCompare(right.name))
}

export function normalizeServers(value) {
  if (!Array.isArray(value)) return []
  const found = new Map()
  for (const entry of value) {
    if (entry && typeof entry.name === 'string' && entry.name !== '' && !found.has(entry.name)) {
      found.set(entry.name, {
        name: entry.name,
        state: normalizeServerState(entry.state),
        source: entry.source === 'managed' ? 'managed' : 'tools',
      })
    }
  }
  return [...found.values()]
}

export function normalizeCatalog(body) {
  const servers = normalizeServers(body && body.servers)
  const known = new Set(servers.map(server => server.name))
  const tools = normalizeTools(body && body.tools, servers.map(server => server.name))
  for (const tool of tools) {
    const server = tool.server || inferServerName(tool.name, known) || 'unknown'
    tool.server = server
    tool.displayName = toolDisplayName(tool.name, server)
    if (!known.has(server)) {
      known.add(server)
      servers.push({ name: server, state: 'connected', source: 'tools' })
    }
  }
  return { servers, tools }
}

export function catalogSignature(catalog) {
  return JSON.stringify({
    servers: catalog.servers.map(server => [server.name, server.state, server.source]),
    tools: catalog.tools.map(tool => [tool.name, tool.server, tool.description]),
  })
}

export function chooseDefaultServer(servers, current) {
  if (typeof current === 'string' && servers.some(server => server.name === current)) return current
  const online = servers.find(server => server.state === 'connected')
  return online ? online.name : (servers.length > 0 ? servers[0].name : null)
}

export function toolsForConnectedServer(tools, server) {
  if (!server || server.state !== 'connected') return []
  return tools.filter(tool => tool.server === server.name)
}

export function parsePatterns(text) {
  const result = []
  const seen = new Set()
  for (const line of String(text).split(/\r?\n/)) {
    const pattern = line.trim()
    if (pattern !== '' && !seen.has(pattern)) {
      seen.add(pattern)
      result.push(pattern)
    }
  }
  return result
}

export function sameStrings(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

export function overrideSignature(overrides) {
  return JSON.stringify(overrides.map(entry => [entry.name, entry.mode]))
}

export function makeDraft(saved) {
  return {
    confirmText: saved.confirmPatterns.join('\n'),
    exemptText: saved.exemptPatterns.join('\n'),
    toolOverrides: saved.toolOverrides.map(entry => ({ ...entry })),
  }
}

/** Build the per-tool rows shown on the page from catalog tools and rules. */
export function buildToolRows(items, confirmPatterns, exemptPatterns, overrideMap) {
  return items.map(tool => {
    const displayName = tool.displayName || toolDisplayName(tool.name, tool.server)
    const baseMode = patternMode(tool.name, confirmPatterns, exemptPatterns, displayName)
    const override = overrideMode(overrideMap, tool.name, displayName)
    return {
      name: tool.name,
      displayName,
      description: tool.description,
      server: tool.server,
      mode: override === undefined ? baseMode : override,
      overridden: override !== undefined,
    }
  })
}

/** Apply the search box and mode filter to tool rows. */
export function filterToolRows(rows, query, filter) {
  const normalizedQuery = query.trim().toLowerCase()
  return rows.filter(row => {
    if (filter === 'ask' && row.mode !== 'ask') return false
    if (filter === 'allow' && row.mode !== 'allow') return false
    if (normalizedQuery === '') return true
    return row.name.toLowerCase().includes(normalizedQuery)
      || row.displayName.toLowerCase().includes(normalizedQuery)
      || row.description.toLowerCase().includes(normalizedQuery)
  })
}
