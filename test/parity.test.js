import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createGate,
  globMatch as hostGlobMatch,
  isToolCovered,
  serverNameForTool,
  toolAlias,
} from '../index.js'
import { normalizeOverrides } from '../src/client/catalog.js'
import * as clientMatching from '../src/client/matching.js'

// Host and Client share shared/mcp-matching.js, which esbuild bundles into
// client.js. These tests exercise the Host policy against the Client modules
// the bundle is built from; CI verifies the committed bundle is up to date.

const internals = { ...clientMatching, normalizeOverrides }

const GLOB_CASES = [
  ['*', ''],
  ['*', 'anything'],
  ['', ''],
  ['', 'x'],
  ['mcp__*', 'mcp__demo__demo_check_health'],
  ['mcp__*', 'native_tool'],
  ['mcp__*', 'mcp__'],
  ['mcp__demo__?', 'mcp__demo__a'],
  ['mcp__demo__?', 'mcp__demo__ab'],
  ['*_read_*', 'mcp__demo__read_file'],
  ['*_read_*', 'mcp__demo__read'],
  ['mcp_?_demo', 'mcp_a_demo'],
  ['mcp_?_demo', 'mcp_ab_demo'],
  ['mcp__demo__*_check', 'mcp__demo__demo_check'],
  ['mcp__demo__*_check', 'mcp__demo__check'],
  ['**', 'abc'],
  ['a*b*c', 'aXXbYYc'],
  ['a*b*c', 'aXXbYY'],
  ['MCP__*', 'mcp__demo__tool'],
  ['mcp__*', 'mcp__demo__工具'],
  ['mcp_??_*', 'mcp_ab_cd'],
  ['mcp_??_*', 'mcp_a_cd'],
]

test('Host and Client globMatch agree on wildcard semantics', () => {
  for (const [pattern, value] of GLOB_CASES) {
    assert.equal(
      internals.globMatch(pattern, value),
      hostGlobMatch(pattern, value),
      `glob ${JSON.stringify(pattern)} against ${JSON.stringify(value)}`,
    )
  }
})

const TOOL_NAMES = [
  'mcp__demo__demo_check_health',
  'mcp__demo__demo_read_file',
  'mcp__demo__custom__raw_name',
  'mcp__my__server__tool',
  'mcp__my__other',
  'mcp__my-server__read_item',
  'mcp__plain',
  'mcp__',
  'native_tool',
  'TOOL_UPPER',
]

const SERVER_SETS = [
  [],
  ['demo'],
  ['demo', 'my'],
  ['my', 'my__server'],
  ['my__server', 'my'],
  ['demo', 'my__server', 'my'],
  ['demo', 'demo'],
]

const PATTERN_CASES = [
  { confirmPatterns: [], exemptPatterns: [] },
  { confirmPatterns: ['mcp__*'], exemptPatterns: [] },
  { confirmPatterns: ['*'], exemptPatterns: [] },
  { confirmPatterns: ['mcp__*'], exemptPatterns: ['mcp_demo_demo_read_*'] },
  { confirmPatterns: ['mcp_demo_*'], exemptPatterns: ['mcp__demo__*'] },
  { confirmPatterns: ['mcp__demo__*'], exemptPatterns: ['mcp_demo_demo_read_*'] },
  { confirmPatterns: ['mcp__my__server__*'], exemptPatterns: [] },
  { confirmPatterns: ['mcp_my_server_*'], exemptPatterns: [] },
  { confirmPatterns: ['mcp_my_*'], exemptPatterns: ['mcp_my_server_tool'] },
  { confirmPatterns: ['mcp__demo__demo_?_e*'], exemptPatterns: [] },
  { confirmPatterns: ['mcp__demo__demo_check_health'], exemptPatterns: [] },
  { confirmPatterns: ['mcp_*'], exemptPatterns: ['mcp__*', 'mcp_demo_*'] },
  { confirmPatterns: ['MCP__*'], exemptPatterns: [] },
  { confirmPatterns: ['mcp__*'], exemptPatterns: ['native_*', 'mcp__plain'] },
]

test('Host and Client resolve server names and display aliases identically', () => {
  for (const serverNames of SERVER_SETS) {
    for (const name of TOOL_NAMES) {
      const clientServer = internals.inferServerName(name, serverNames)
      assert.equal(
        clientServer,
        serverNameForTool(name, serverNames),
        `server for ${name} with known ${JSON.stringify(serverNames)}`,
      )
      assert.equal(
        internals.toolDisplayName(name, clientServer),
        toolAlias(name, serverNames),
        `alias for ${name} with known ${JSON.stringify(serverNames)}`,
      )
    }
  }
})

test('Host policy and Client preview agree for every pattern, alias, and server set', () => {
  for (const serverNames of SERVER_SETS) {
    for (const patterns of PATTERN_CASES) {
      const gate = createGate(patterns, { serverNames })
      for (const name of TOOL_NAMES) {
        const clientServer = internals.inferServerName(name, serverNames)
        const alias = internals.toolDisplayName(name, clientServer)
        const preview = internals.patternMode(
          name,
          patterns.confirmPatterns,
          patterns.exemptPatterns,
          alias,
        )
        const host = isToolCovered(name, gate) ? 'ask' : 'allow'
        assert.equal(
          preview,
          host,
          `${name} with ${JSON.stringify(patterns)} and known ${JSON.stringify(serverNames)}`,
        )
      }
    }
  }
})

test('Host policy and Client preview agree when per-tool overrides are present', () => {
  const serverNames = ['demo']
  const overrides = [
    { name: 'mcp__demo__demo_check_health', mode: 'allow' },
    { name: 'mcp_demo_demo_read_file', mode: 'ask' },
    { name: 'mcp__demo__custom__raw_name', mode: 'allow' },
    { name: 'mcp_demo_custom__raw_name', mode: 'ask' },
  ]
  const patterns = {
    confirmPatterns: ['mcp__*'],
    exemptPatterns: ['mcp__demo__*'],
  }
  const gate = createGate({ ...patterns, toolOverrides: overrides }, { serverNames })
  const overrideMap = new Map(internals.normalizeOverrides(overrides).map(entry => [entry.name, entry.mode]))
  for (const name of TOOL_NAMES) {
    const clientServer = internals.inferServerName(name, serverNames)
    const alias = internals.toolDisplayName(name, clientServer)
    const preview = internals.overrideMode(overrideMap, name, alias)
      ?? internals.patternMode(name, patterns.confirmPatterns, patterns.exemptPatterns, alias)
    assert.equal(preview, isToolCovered(name, gate) ? 'ask' : 'allow', name)
  }
})
