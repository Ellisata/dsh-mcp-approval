/**
 * Diagnostics for errors the plugin intentionally swallows.
 *
 * Host integration degrades instead of throwing when DSH internals are
 * missing or changing. Every swallowed error is still recorded here so
 * troubleshooting stays possible: with DSH_MCP_APPROVAL_DEBUG=1 each
 * occurrence is logged to stderr with a `[dsh-mcp-approval]` prefix and route
 * payloads include a `diagnostics` snapshot. When the variable is unset the
 * plugin behaves exactly as before and only keeps the bounded in-memory
 * snapshot for later inspection.
 */

const MAX_STAGE_LENGTH = 80
const MAX_MESSAGE_LENGTH = 300
const MAX_DETAILS_LENGTH = 120
const MAX_TRACKED_STAGES = 20

function sanitize(text) {
  return String(text).replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim()
}

function bounded(text, max) {
  const clean = sanitize(text)
  return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean
}

/** Turn any thrown value into a bounded, single-line description. */
export function describeError(error) {
  if (error === undefined || error === null) return 'unknown error'
  if (typeof error === 'string') return bounded(error, MAX_MESSAGE_LENGTH)
  const name = typeof error.name === 'string' && error.name !== '' ? error.name : 'Error'
  const message = typeof error.message === 'string' ? error.message : String(error)
  return bounded(message === '' ? name : `${name}: ${message}`, MAX_MESSAGE_LENGTH)
}

/** True when DSH_MCP_APPROVAL_DEBUG is set to anything other than 0/false/off. */
export function isDebugEnabled(env = globalThis.process?.env) {
  const value = env?.DSH_MCP_APPROVAL_DEBUG
  if (typeof value !== 'string') return false
  const normalized = value.trim().toLowerCase()
  return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== 'off'
}

/**
 * Create an isolated diagnostics store. Recording keeps the latest message
 * and count per stage (bounded in size); logging is gated by the debug flag.
 */
export function createDiagnostics(options = {}) {
  const readEnv = typeof options.env === 'function'
    ? options.env
    : () => globalThis.process?.env
  const log = typeof options.log === 'function'
    ? options.log
    : (...args) => console.warn(...args)
  const errors = new Map()
  let totalErrors = 0

  return {
    record(stage, error, details) {
      totalErrors++
      const key = bounded(stage, MAX_STAGE_LENGTH)
      const entry = {
        stage: key,
        message: describeError(error),
        details: details === undefined ? '' : bounded(details, MAX_DETAILS_LENGTH),
        count: (errors.get(key)?.count ?? 0) + 1,
      }
      if (!errors.has(key) && errors.size >= MAX_TRACKED_STAGES) {
        errors.delete(errors.keys().next().value)
      }
      errors.set(key, entry)
      if (isDebugEnabled(readEnv())) {
        const suffix = entry.details === '' ? '' : ` (${entry.details})`
        log(`[dsh-mcp-approval] ${entry.stage}${suffix}: ${entry.message}`)
      }
    },
    snapshot() {
      return {
        debugLogging: isDebugEnabled(readEnv()),
        totalErrors,
        errors: [...errors.values()].map(entry => ({ ...entry })),
      }
    },
    clear() {
      errors.clear()
      totalErrors = 0
    },
  }
}

/**
 * Fallback store for callers without a plugin context (library use, tests).
 * Plugin runtime code should use diagnosticsFor(owner) instead so records are
 * isolated per plugin instance.
 */
export const diagnostics = createDiagnostics()

const scopedStores = new WeakMap()

/**
 * The diagnostics store for one plugin instance, keyed by its host context
 * (or another stable per-instance object such as the MCP manager). Primitive
 * or missing owners fall back to the shared store.
 */
export function diagnosticsFor(owner) {
  if (owner === null || (typeof owner !== 'object' && typeof owner !== 'function')) return diagnostics
  let store = scopedStores.get(owner)
  if (store === undefined) {
    store = createDiagnostics()
    scopedStores.set(owner, store)
  }
  return store
}
