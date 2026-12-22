/**
 * Tool-name matching shared by the Host policy (policy.js) and the Client
 * preview (src/client/matching.js).
 *
 * Pure functions only: no Node, DSH, or DOM APIs. The Host imports this module
 * directly and esbuild bundles it into client.js, so both sides agree on
 * wildcard semantics, server attribution, and display aliases by construction.
 */

export const MCP_TOOL_PREFIX = 'mcp__'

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
  if (typeof name !== 'string' || !name.startsWith(MCP_TOOL_PREFIX)) return null
  let matched = null
  for (const server of serverNames) {
    if (typeof server !== 'string' || server === '') continue
    if (name.startsWith(`${MCP_TOOL_PREFIX}${server}__`) && (matched === null || server.length > matched.length)) {
      matched = server
    }
  }
  if (matched !== null) return matched
  const rest = name.slice(MCP_TOOL_PREFIX.length)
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
  if (typeof name !== 'string' || !name.startsWith(MCP_TOOL_PREFIX)) return name
  const server = serverNameForTool(name, serverNames)
  if (server !== null) {
    const prefix = `${MCP_TOOL_PREFIX}${server}__`
    if (name.startsWith(prefix)) return `mcp_${server}_${name.slice(prefix.length)}`
  }
  return `mcp_${name.slice(MCP_TOOL_PREFIX.length)}`
}

/**
 * Decide the mode implied by pattern rules alone (`'ask'` or `'allow'`).
 * Both the real name and the display alias are matched against each pattern
 * list; exemptions win over confirmations.
 * @param {string} name
 * @param {string[]} confirmPatterns
 * @param {string[]} exemptPatterns
 * @param {string} [alias]
 */
export function patternMode(name, confirmPatterns, exemptPatterns, alias = name) {
  const names = alias !== name ? [name, alias] : [name]
  const matches = patterns => patterns.some(pattern => names.some(candidate => globMatch(pattern, candidate)))
  if (!matches(confirmPatterns)) return 'allow'
  return matches(exemptPatterns) ? 'allow' : 'ask'
}

/**
 * Resolve a per-tool override for `name`. The configuration page writes the
 * real tool name, but hand-written configs may use the single-underscore
 * display alias; an entry keyed by the real name takes precedence.
 * @param {Map<string, 'ask' | 'allow'>} overrides
 * @param {string} name
 * @param {string} [alias]
 * @returns {'ask' | 'allow' | undefined}
 */
export function overrideMode(overrides, name, alias = name) {
  const exact = overrides.get(name)
  if (exact !== undefined) return exact
  return alias !== name ? overrides.get(alias) : undefined
}
