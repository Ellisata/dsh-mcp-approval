import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

function loadClientModule() {
  let loaded
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(entry) {
          loaded = entry
        },
      },
    },
  })
  assert.ok(loaded, 'client module must register with the module loader')
  const React = {
    createElement() {},
    useCallback(fn) { return fn },
    useEffect() {},
    useMemo(fn) { return fn() },
    useRef(initial) { return { current: initial } },
    useState(initial) { return [initial, () => {}] },
  }
  const plugin = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected client import: ${name}`)
  })
  return { loaded, plugin }
}

test('client module registers one Plugins row configuration page', () => {
  const { loaded, plugin } = loadClientModule()
  assert.equal(loaded.id, 'dsh-mcp-approval')
  assert.deepEqual([...plugin.inject], ['slots', 'locale'])

  const dictionaries = {}
  const registrations = []
  const injectedSlots = []
  const disposers = []
  const ctx = {
    effect(callback) {
      const disposer = callback()
      if (typeof disposer === 'function') disposers.push(disposer)
      return disposer
    },
    get(service) {
      if (service === 'locale') {
        return {
          register(ns, values) {
            dictionaries[ns] = values
            return () => {}
          },
        }
      }
      if (service === 'slots') {
        return {
          inject(slot, callback) {
            injectedSlots.push(slot)
            return callback()
          },
          register(registration, component) {
            registrations.push({ registration, component })
            return () => {}
          },
        }
      }
      return undefined
    },
  }
  plugin.apply(ctx)

  assert.deepEqual(injectedSlots, ['plugins.row.config'])
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].registration.name, 'plugins.row.config')
  assert.equal(registrations[0].registration.key, 'dsh-mcp-approval#dsh-mcp-approval')
  assert.equal(typeof registrations[0].component, 'function')
  assert.equal(disposers.length, 1)
})

test('client locale dictionaries have matching zh and en keys', () => {
  const { plugin } = loadClientModule()
  let dictionaries
  const ctx = {
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') {
        return {
          register(_ns, values) {
            dictionaries = values
            return () => {}
          },
        }
      }
      if (service === 'slots') {
        return { inject(_slot, callback) { return callback() }, register() { return () => {} } }
      }
      return undefined
    },
  }
  plugin.apply(ctx)
  assert.deepEqual(Object.keys(dictionaries.zh).sort(), Object.keys(dictionaries.en).sort())
  for (const key of Object.keys(dictionaries.zh)) {
    assert.ok(dictionaries.zh[key].length > 0, `zh.${key} is empty`)
    assert.ok(dictionaries.en[key].length > 0, `en.${key} is empty`)
  }
})

test('client page degrades when its optional services are absent', () => {
  const { plugin } = loadClientModule()
  assert.equal(plugin.apply({ get() { return undefined } }), undefined)
})

function internals() {
  return loadClientModule().plugin._internals
}

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

test('normalizeCatalog keeps server order and status while attaching tools to their server', () => {
  const { normalizeCatalog } = internals()
  const catalog = normalizeCatalog({
    servers: [
      { name: 'offline', state: 'failed', source: 'managed' },
      { name: 'alpha', state: 'connected', source: 'managed' },
      { name: 'alpha', state: 'disabled', source: 'managed' },
      { name: '', state: 'connected', source: 'managed' },
      { name: 'weird', state: 'not-a-known-state', source: 'managed' },
    ],
    tools: [
      { name: 'mcp__alpha__read', description: 'Read alpha', server: 'alpha' },
      { name: 'mcp__alpha__write', description: 'Write alpha' },
      { name: 'mcp__offline__stale', description: 'Still listed', server: 'offline' },
      { name: 'mcp__ghost__ping', description: 'Server missing from server list', server: 'ghost' },
      { name: 'mcp__alpha__read', description: 'Duplicate ignored', server: 'alpha' },
      { name: 'read', description: 'Native tool', server: 'native' },
    ],
  })
  assert.deepEqual(plain(catalog.servers), [
    { name: 'offline', state: 'failed', source: 'managed' },
    { name: 'alpha', state: 'connected', source: 'managed' },
    { name: 'weird', state: 'unknown', source: 'managed' },
    { name: 'ghost', state: 'connected', source: 'tools' },
  ])
  assert.deepEqual(plain(catalog.tools.map(tool => [tool.name, tool.server, tool.description])), [
    ['mcp__alpha__read', 'alpha', 'Duplicate ignored'],
    ['mcp__alpha__write', 'alpha', 'Write alpha'],
    ['mcp__ghost__ping', 'ghost', 'Server missing from server list'],
    ['mcp__offline__stale', 'offline', 'Still listed'],
  ])
})

test('normalizeCatalog remains compatible with a tool-only catalog and assigns inferred servers', () => {
  const { normalizeCatalog } = internals()
  const catalog = normalizeCatalog({
    tools: [
      { name: 'mcp__github__search', description: 'Search' },
      { name: 'mcp__db__read', description: 'Read' },
      { name: 'mcp__my__server__list', description: 'Ambiguous without manager metadata' },
      { name: 'mcp__naked', description: 'No double separator' },
      { name: 'mcp__', description: 'Empty rest' },
    ],
  })
  assert.deepEqual(plain(catalog.servers.map(server => server.name)), ['unknown', 'db', 'github', 'my', 'naked'])
  assert.ok(catalog.servers.every(server => server.state === 'connected' && server.source === 'tools'))
  assert.deepEqual(plain(catalog.tools.map(tool => [tool.name, tool.server])), [
    ['mcp__', 'unknown'],
    ['mcp__db__read', 'db'],
    ['mcp__github__search', 'github'],
    ['mcp__my__server__list', 'my'],
    ['mcp__naked', 'naked'],
  ])
})

test('inferServerName prefers the longest known server prefix for ambiguous names', () => {
  const { inferServerName } = internals()
  assert.equal(inferServerName('mcp__my__server__tool', ['my', 'my__server']), 'my__server')
  assert.equal(inferServerName('mcp__my-server__tool', ['my-server']), 'my-server')
  assert.equal(inferServerName('mcp__github__search', []), 'github')
  assert.equal(inferServerName('native', ['native']), null)
  assert.equal(inferServerName('mcp__', []), null)
})

test('tool rows use a single-underscore server prefix while keeping the real tool name for policy', () => {
  const { normalizeCatalog, toolDisplayName } = internals()
  const catalog = normalizeCatalog({
    servers: [{ name: 'demo', state: 'connected', source: 'managed' }],
    tools: [
      { name: 'mcp__demo__demo_check_health', description: 'Check health', server: 'demo' },
      { name: 'mcp__demo__demo_list_files', description: 'List files', server: 'demo' },
      { name: 'mcp__demo__custom__raw_name', description: 'Raw double underscores stay', server: 'demo' },
    ],
  })
  assert.deepEqual(plain(catalog.tools.map(tool => [tool.name, tool.displayName, tool.server])), [
    ['mcp__demo__custom__raw_name', 'mcp_demo_custom__raw_name', 'demo'],
    ['mcp__demo__demo_check_health', 'mcp_demo_demo_check_health', 'demo'],
    ['mcp__demo__demo_list_files', 'mcp_demo_demo_list_files', 'demo'],
  ])
  assert.equal(toolDisplayName('mcp__my-server__read_item', 'my-server'), 'mcp_my-server_read_item')
  assert.equal(toolDisplayName('mcp__alpha__normalized_' + 'x'.repeat(40) + '_abcdef123456', 'alpha'),
    'mcp_alpha_normalized_' + 'x'.repeat(40) + '_abcdef123456')
  assert.equal(toolDisplayName('mcp__plain', 'plain'), 'mcp_plain')
  assert.equal(toolDisplayName('native_tool', 'native'), 'native_tool')
})

test('patternMode previews rules written with either the displayed alias or the real tool name', () => {
  const { patternMode } = internals()
  const real = 'mcp__demo__demo_check_health'
  const alias = 'mcp_demo_demo_check_health'
  assert.equal(patternMode(real, ['mcp_demo_*'], [], alias), 'ask')
  assert.equal(patternMode(real, ['mcp__demo__*'], [], alias), 'ask')
  assert.equal(patternMode(real, ['mcp_demo_demo_check_*'], [], alias), 'ask')
  assert.equal(patternMode(real, ['mcp_demo_*'], ['mcp_demo_demo_check_health'], alias), 'allow')
  assert.equal(patternMode(real, ['mcp__demo__*'], ['mcp_demo_demo_check_*'], alias), 'allow')
  assert.equal(patternMode(real, ['mcp_other_*'], [], alias), 'allow')
  assert.equal(patternMode(real, ['mcp__*'], ['mcp_demo_demo_read_*'], alias), 'ask')
  assert.equal(patternMode(real, [], [], alias), 'allow')
  assert.equal(patternMode('mcp__custom__tool', ['mcp_custom_*'], [], 'mcp_custom_tool'), 'ask')
})

test('catalogSignature detects live server state transitions but ignores identical snapshots', () => {
  const { normalizeCatalog, catalogSignature } = internals()
  const snapshot = state => normalizeCatalog({
    servers: [{ name: 'demo', state, source: 'managed' }],
    tools: [{ name: 'mcp__demo__list', description: 'List', server: 'demo' }],
  })
  const reconnecting = catalogSignature(snapshot('reconnecting'))
  const failed = catalogSignature(snapshot('failed'))
  const connected = catalogSignature(snapshot('connected'))
  assert.notEqual(reconnecting, failed)
  assert.notEqual(failed, connected)
  assert.notEqual(reconnecting, connected)
  assert.equal(catalogSignature(snapshot('reconnecting')), reconnecting)
})

test('chooseDefaultServer keeps a live selection, otherwise prefers the first online server', () => {
  const { chooseDefaultServer } = internals()
  const servers = [
    { name: 'offline', state: 'failed' },
    { name: 'waiting', state: 'waiting-credentials' },
    { name: 'online', state: 'connected' },
    { name: 'also-online', state: 'connected' },
  ]
  assert.equal(chooseDefaultServer(servers, 'waiting'), 'waiting')
  assert.equal(chooseDefaultServer(servers, 'removed'), 'online')
  assert.equal(chooseDefaultServer(servers.filter(server => server.state !== 'connected'), null), 'offline')
  assert.equal(chooseDefaultServer([], 'offline'), null)
})

test('only an online server exposes its tools; residual tools stay hidden for every other state', () => {
  const { toolsForConnectedServer } = internals()
  const tools = [
    { name: 'mcp__alpha__read', server: 'alpha' },
    { name: 'mcp__alpha__write', server: 'alpha' },
    { name: 'mcp__beta__read', server: 'beta' },
  ]
  assert.deepEqual(
    plain(toolsForConnectedServer(tools, { name: 'alpha', state: 'connected' }).map(tool => tool.name)),
    ['mcp__alpha__read', 'mcp__alpha__write'],
  )
  for (const state of [
    'connecting', 'reconnecting', 'waiting-credentials', 'waiting-authorization',
    'disabled', 'failed', 'closed', 'unreachable', 'unknown',
  ]) {
    assert.deepEqual(plain(toolsForConnectedServer(tools, { name: 'alpha', state })), [], state)
  }
  assert.deepEqual(plain(toolsForConnectedServer(tools, null)), [])
})

test('every normalized server state has a localized label and empty-list hint', () => {
  const { serverMeta, serverEmptyHint } = internals()
  const { plugin } = loadClientModule()
  let dictionaries
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') {
        return { register(_ns, values) { dictionaries = values; return () => {} } }
      }
      if (service === 'slots') {
        return { inject(_slot, callback) { return callback() }, register() { return () => {} } }
      }
      return undefined
    },
  })
  const states = [
    'connected', 'connecting', 'reconnecting', 'waiting-credentials',
    'waiting-authorization', 'disabled', 'failed', 'closed', 'unreachable', 'unknown',
  ]
  const tones = {}
  for (const state of states) {
    const meta = serverMeta(state)
    const hint = serverEmptyHint(state)
    tones[state] = meta.tone
    assert.ok(dictionaries.zh[meta.label], `missing zh label for ${state}`)
    assert.ok(dictionaries.en[meta.label], `missing en label for ${state}`)
    assert.ok(dictionaries.zh[hint], `missing zh hint for ${state}`)
    assert.ok(dictionaries.en[hint], `missing en hint for ${state}`)
  }
  assert.equal(tones.connected, 'success')
  assert.equal(tones.connecting, 'warn')
  assert.equal(tones.reconnecting, 'error')
  assert.equal(tones['waiting-credentials'], 'warn')
  assert.equal(tones['waiting-authorization'], 'warn')
  assert.equal(tones.disabled, 'idle')
  assert.equal(tones.failed, 'error')
  assert.equal(tones.closed, 'error')
  assert.equal(tones.unreachable, 'error')
  assert.equal(serverMeta('not-a-state'), serverMeta('unknown'))
  assert.equal(serverEmptyHint('not-a-state'), 'hintUnknown')
  assert.equal(dictionaries.zh.statusReconnecting, '离线')
  assert.equal(dictionaries.en.statusReconnecting, 'Offline')
  assert.match(dictionaries.zh.hintReconnecting, /离线/)
  assert.match(dictionaries.en.hintReconnecting, /offline/i)
})
