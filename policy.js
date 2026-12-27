/**
 * Approval policy: configuration schema, tool-name matching, and the
 * pre-execute decision. Pure functions only; the DSH wiring lives in index.js,
 * decision shapes in contracts.js, and host-specific contracts in
 * mcp-host-adapter.js.
 */

import Schema from '@deepseek-ai/schemastery'
import { PRE_EXECUTE_ASK, isAllowDecision } from './contracts.js'
import { MCP_TOOL_PREFIX, overrideMode, patternMode, serverNameForTool, toolAlias } from './shared/mcp-matching.js'

export const DEFAULT_CONFIRM_PATTERNS = Object.freeze([`${MCP_TOOL_PREFIX}*`])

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

export { globMatch } from './shared/mcp-matching.js'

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
  const alias = toolAlias(name, gate.serverNames ?? [])
  const override = overrideMode(gate.toolOverrides, name, alias)
  if (override !== undefined) return override === 'ask'
  return patternMode(name, gate.confirmPatterns, gate.exemptPatterns, alias) === 'ask'
}

const MAX_SUMMARY_FIELDS = 5
const MAX_SUMMARY_VALUE = 48
const MAX_SUMMARY_LENGTH = 180
const MAX_SUMMARY_DEPTH = 2
const MAX_KEY_LENGTH = 32

// Argument keys whose values never enter the prompt, matched per word token at
// any nesting level (camelCase and separators both split into tokens).
const SENSITIVE_KEY_TOKENS = new Set([
  'password', 'passwd', 'pwd', 'secret', 'secrets', 'token', 'tokens', 'key', 'keys',
  'apikey', 'auth', 'authorization', 'cookie', 'cookies', 'credential', 'credentials',
  'session', 'signature', 'sign', 'private', 'bearer', 'otp', 'pin',
])

// Best-effort hints for the action label. They come from the tool name, the
// HTTP method argument, or the declared `[read]`/`[write]` description tag;
// the target server can define any verb, so the label is a readability aid,
// not a security claim.
const DELETE_TOKENS = new Set([
  'delete', 'remove', 'drop', 'clear', 'destroy', 'purge', 'erase', 'revoke', 'truncate',
])
const WRITE_TOKENS = new Set([
  'write', 'update', 'set', 'create', 'add', 'insert', 'modify', 'edit', 'save',
  'upload', 'send', 'post', 'put', 'patch', 'grant', 'enable', 'disable', 'start',
  'stop', 'restart', 'execute', 'approve', 'reject',
])
const READ_TOKENS = new Set([
  'read', 'get', 'list', 'search', 'query', 'fetch', 'find', 'describe', 'status',
  'info', 'view', 'show', 'count', 'preview',
])

const ACTION_LABELS = {
  zh: { read: '读取操作', write: '写入操作', delete: '删除操作', call: '调用操作' },
  en: { read: 'read', write: 'write', delete: 'delete', call: 'call' },
}

function cleanText(value) {
  return typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim() : ''
}

function shortenScalar(value) {
  const text = cleanText(typeof value === 'string' ? value : String(value))
  return text.length > MAX_SUMMARY_VALUE ? `${text.slice(0, MAX_SUMMARY_VALUE - 3)}...` : text
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function isSensitiveKey(key) {
  return nameTokens(key).some(token => SENSITIVE_KEY_TOKENS.has(token))
}

function formatKey(key) {
  const cleaned = cleanText(key)
  return cleaned.length > MAX_KEY_LENGTH ? `${cleaned.slice(0, MAX_KEY_LENGTH - 3)}...` : cleaned
}

function collectEntries(entries, topKey, prefix, value, depth) {
  if (entries.length >= MAX_SUMMARY_FIELDS) return
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const text = shortenScalar(value)
    if (text !== '') entries.push({ topKey, text: `${prefix}=${text}` })
    return
  }
  if (Array.isArray(value)) {
    if (value.length > 0) entries.push({ topKey, text: `${prefix}[${value.length}]` })
    return
  }
  if (!isPlainObject(value) || depth >= MAX_SUMMARY_DEPTH) return
  for (const [childKey, childValue] of Object.entries(value)) {
    if (entries.length >= MAX_SUMMARY_FIELDS) break
    if (isSensitiveKey(childKey)) continue
    const key = formatKey(childKey)
    if (key === '') continue
    collectEntries(entries, topKey, `${prefix}.${key}`, childValue, depth + 1)
  }
}

/**
 * Show a bounded target summary without serializing the whole argument object:
 * primitives as `key=value`, plain objects flattened up to MAX_SUMMARY_DEPTH
 * levels as `parent.child=value`, arrays as `key[count]`. Keys that look
 * sensitive are skipped at every level. Top-level arguments with nothing
 * displayed are reported as a count only.
 */
function summarizeTargets(args) {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return { summary: '', hiddenCount: 0 }
  }
  const topKeys = Object.keys(args)
  const entries = []
  for (const topKey of topKeys) {
    if (entries.length >= MAX_SUMMARY_FIELDS) break
    if (isSensitiveKey(topKey)) continue
    const key = formatKey(topKey)
    if (key === '') continue
    collectEntries(entries, topKey, key, args[topKey], 0)
  }
  let summary = ''
  const shownTopKeys = new Set()
  for (const entry of entries) {
    const candidate = summary === '' ? entry.text : `${summary} · ${entry.text}`
    if (candidate.length > MAX_SUMMARY_LENGTH) break
    summary = candidate
    shownTopKeys.add(entry.topKey)
  }
  return { summary, hiddenCount: Math.max(0, topKeys.length - shownTopKeys.size) }
}

function nameTokens(value) {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

function actionFromMethod(args) {
  const method = typeof args === 'object' && args !== null ? args.method : undefined
  if (typeof method !== 'string') return null
  const upper = method.toUpperCase()
  if (upper === 'DELETE') return 'delete'
  if (upper === 'POST' || upper === 'PUT' || upper === 'PATCH') return 'write'
  if (upper === 'GET' || upper === 'HEAD' || upper === 'OPTIONS') return 'read'
  return null
}

function actionFromDescription(description) {
  if (typeof description !== 'string') return null
  const match = /^\s*\[(read|write|delete)\]/i.exec(description)
  return match === null ? null : match[1].toLowerCase()
}

function classifyAction(tool, args, description) {
  const tokens = nameTokens(tool)
  if (tokens.some(token => DELETE_TOKENS.has(token))) return 'delete'
  if (tokens.some(token => WRITE_TOKENS.has(token))) return 'write'
  if (tokens.some(token => READ_TOKENS.has(token))) return 'read'
  return actionFromMethod(args) ?? actionFromDescription(description) ?? 'call'
}

/**
 * Structured prompt data, kept separate from rendering so the display text
 * can be reshaped (for example to a multi-line host layout) in one place.
 * `server` is null when the name cannot be split into the `mcp__server__tool`
 * form; `tool` then holds the full sanitized name.
 */
function buildPromptModel(exec, gate) {
  const name = cleanText(exec.name) || cleanText(String(exec.name ?? ''))
  const serverName = typeof exec.name === 'string'
    ? serverNameForTool(exec.name, gate?.serverNames ?? [])
    : null
  let server = serverName === null ? null : cleanText(serverName) || null
  let tool = name
  if (serverName !== null) {
    const prefix = `${MCP_TOOL_PREFIX}${serverName}__`
    if (exec.name.startsWith(prefix)) {
      tool = cleanText(exec.name.slice(prefix.length)) || name
    } else {
      server = null
    }
  }
  const { summary, hiddenCount } = summarizeTargets(exec.arguments)
  const description = exec.definition?.description
  return {
    server,
    tool,
    action: classifyAction(tool, exec.arguments, description),
    summary,
    hiddenCount,
  }
}

function renderPrompt(model, locale) {
  const action = ACTION_LABELS[locale][model.action]
  const target = model.summary === ''
    ? ''
    : (locale === 'zh' ? `目标：${model.summary}` : `Target: ${model.summary}`)
  const hidden = model.hiddenCount > 0
    ? (locale === 'zh'
      ? `另有 ${model.hiddenCount} 个参数未展示`
      : `${model.hiddenCount} more argument${model.hiddenCount === 1 ? '' : 's'} hidden`)
    : ''
  const detail = [target, hidden].filter(part => part !== '').join(locale === 'zh' ? '；' : '; ')
  if (locale === 'zh') {
    const ask = model.server === null
      ? `允许调用 MCP 工具 ${model.tool}（${action}）？`
      : `允许 ${model.server} 调用 ${model.tool}（${action}）？`
    return `${ask}${detail}`
  }
  const ask = model.server === null
    ? `Allow MCP tool ${model.tool} (${action})?`
    : `Allow ${model.server} to call ${model.tool} (${action})?`
  return detail === '' ? ask : `${ask} ${detail}`
}

function buildAsk(exec, gate) {
  const model = buildPromptModel(exec, gate)
  // `reason` is persisted in the approval audit log: keep it free of arguments.
  return {
    kind: PRE_EXECUTE_ASK,
    reason: `MCP tool requires user approval: ${exec.name}`,
    displayReason: {
      en: renderPrompt(model, 'en'),
      zh: renderPrompt(model, 'zh'),
    },
  }
}

/**
 * Apply this plugin's policy to an already-computed waterfall decision.
 * Existing deny, cancel, and ask decisions are returned unchanged.
 */
export function evaluatePreExecution(exec, decision, gate) {
  if (!isAllowDecision(decision) || !isToolCovered(exec.name, gate)) return decision
  return buildAsk(exec, gate)
}
