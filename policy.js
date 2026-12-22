/**
 * Approval policy: configuration schema, tool-name matching, and the
 * pre-execute decision. Pure functions only; the DSH wiring lives in index.js,
 * decision shapes in contracts.js, and host-specific contracts in
 * mcp-host-adapter.js.
 */

import Schema from '@deepseek-ai/schemastery'
import { PRE_EXECUTE_ASK, isAllowDecision } from './contracts.js'
import { MCP_TOOL_PREFIX, overrideMode, patternMode, toolAlias } from './shared/mcp-matching.js'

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
    kind: PRE_EXECUTE_ASK,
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
  if (!isAllowDecision(decision) || !isToolCovered(exec.name, gate)) return decision
  return buildAsk(exec)
}
