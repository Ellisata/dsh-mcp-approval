import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import * as catalogModule from '../src/client/catalog.js'
import * as matchingModule from '../src/client/matching.js'
import { SERVER_EMPTY_HINT, SERVER_STATE_META } from '../src/client/constants.js'
import { MANAGED_SERVER_STATES } from '../shared/mcp-states.js'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

function loadClientModule(reactOverrides = {}, globals = {}) {
  let loaded
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(entry) {
          loaded = entry
        },
      },
    },
    ...globals,
  })
  assert.ok(loaded, 'client module must register with the module loader')
  const React = {
    createElement() {},
    useCallback(fn) { return fn },
    useEffect() {},
    useMemo(fn) { return fn() },
    useRef(initial) { return { current: initial } },
    useState(initial) { return [initial, () => {}] },
    ...reactOverrides,
  }
  const plugin = loaded.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected client import: ${name}`)
  })
  return { loaded, plugin }
}

test('client module registers both the Plugins row and Settings section pages from the same form', () => {
  const { loaded, plugin } = loadClientModule()
  assert.equal(loaded.id, 'dsh-mcp-approval')
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'configForms'])

  const dictionaries = {}
  const registrations = []
  const injectedSlots = []
  const disposers = []
  const formRequests = []
  const settingsForm = {
    getSnapshot: () => ({ status: 'unavailable' }),
    subscribe: () => () => {},
    mutate: async () => true,
  }
  let activeLocale = 'zh'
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
          bind(ns) {
            return key => dictionaries[ns]?.[activeLocale]?.[key] ?? key
          },
        }
      }
      if (service === 'configForms') {
        return {
          get(id) {
            formRequests.push(id)
            return settingsForm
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

  assert.deepEqual(injectedSlots, ['plugins.row.config', 'settings.section'])
  assert.equal(registrations.length, 2)
  const row = registrations[0]
  const settings = registrations[1]
  assert.equal(row.registration.name, 'plugins.row.config')
  assert.equal(row.registration.key, 'dsh-mcp-approval#dsh-mcp-approval')
  assert.equal(typeof row.component, 'function')
  assert.equal(settings.registration.name, 'settings.section')
  assert.equal(settings.registration.id, 'dsh-mcp-approval')
  assert.equal(settings.registration.order, 100)
  assert.equal(settings.registration.locale, 'dshMcpApproval')
  assert.equal(settings.registration.label(), 'MCP 工具审批')
  activeLocale = 'en'
  assert.equal(settings.registration.label(), 'MCP tool approvals')
  const injected = settings.registration.inject()
  assert.equal(injected.form, settingsForm)
  assert.deepEqual(formRequests, ['dsh-mcp-approval'])
  assert.equal(typeof settings.component, 'function')
  assert.equal(disposers.length, 1)
})

test('settings page subscribes to the shared config controller and republishes snapshots', () => {
  let snapshot = { status: 'loading' }
  let listener
  let subscriptions = 0
  let updates = 0
  let effect
  const controller = {
    getSnapshot: () => snapshot,
    subscribe(callback) {
      listener = callback
      subscriptions++
      return () => {}
    },
    mutate: async () => true,
  }
  const { plugin } = loadClientModule({
    useEffect(callback) { effect = callback },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => { updates++ }]
    },
  })
  let settings
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') {
        return { register() { return () => {} }, bind() { return key => key } }
      }
      if (service === 'slots') {
        return {
          inject(_slot, callback) { return callback() },
          register(registration, component) {
            if (registration.name === 'settings.section') settings = { registration, component }
            return () => {}
          },
        }
      }
      if (service === 'configForms') return { get() { return controller } }
      return undefined
    },
  })
  settings.component({ form: controller, t: key => key })
  assert.equal(typeof effect, 'function')
  const dispose = effect()
  assert.equal(typeof dispose, 'function')
  assert.equal(subscriptions, 1)
  const before = updates
  snapshot = { status: 'ready' }
  listener()
  assert.equal(updates, before + 1)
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
  return { ...matchingModule, ...catalogModule }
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

test('ApprovalPage renders servers, tools, action bar, and advanced rules from the split modules', () => {
  const servers = [
    { name: 'demo', state: 'connected', source: 'managed' },
    { name: 'offline', state: 'failed', source: 'managed' },
  ]
  const tools = [
    { name: 'mcp__demo__read', description: 'Read demo', server: 'demo' },
    { name: 'mcp__demo__write', description: 'Write demo', server: 'demo' },
  ]
  const hookStates = [
    null,
    false,
    null,
    { status: 'ready', items: tools, servers },
    'demo',
    { id: 0, method: 'GET' },
    '',
    'all',
  ]
  let hookIndex = 0
  const elements = []
  const { plugin } = loadClientModule({
    createElement(...args) {
      elements.push(args)
      return args
    },
    useState(initial) {
      const value = hookIndex < hookStates.length
        ? hookStates[hookIndex]
        : (typeof initial === 'function' ? initial() : initial)
      hookIndex++
      return [value, () => {}]
    },
  })
  let page
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') return { register() { return () => {} }, bind() { return key => key } }
      if (service === 'slots') {
        return {
          inject(_slot, callback) { return callback() },
          register(registration, component) {
            if (registration.name === 'plugins.row.config') page = component
            return () => {}
          },
        }
      }
      return undefined
    },
  })
  const form = {
    state: {
      status: 'ready',
      writable: true,
      revision: 1,
      value: { confirmPatterns: ['mcp__*'], exemptPatterns: [], toolOverrides: [] },
    },
    mutate: async () => true,
  }
  const tree = page({ t: key => key, view: 'page', form })
  assert.ok(Array.isArray(tree))
  const text = JSON.stringify(elements)
  for (const expected of ['demo', 'offline', 'mcp_demo_read', 'mcp_demo_write', 'resetAll', 'discard', 'save', 'advanced']) {
    assert.ok(text.includes(expected), `rendered tree should include ${expected}`)
  }
})

function createHookRuntime() {
  const states = [];
  const refs = [];
  const effects = [];
  let cursor = 0;
  let pendingEffects = [];
  let queued = false;
  let component = null;
  let props = null;
  let tree = null;

  const changed = (previous, next) => previous.length !== next.length
    || previous.some((value, index) => !Object.is(value, next[index]));

  const flushEffects = () => {
    while (pendingEffects.length > 0) {
      const { index, fn, deps } = pendingEffects.shift();
      const previous = effects[index];
      if (previous && typeof previous.cleanup === 'function') previous.cleanup();
      effects[index] = { deps, cleanup: fn() };
    }
  };

  const render = () => {
    cursor = 0;
    pendingEffects = [];
    tree = component(props);
    flushEffects();
  };

  const requestRerender = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; render(); });
  };

  const react = {
    createElement(...args) { return args; },
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      const setValue = (next) => {
        const value = typeof next === 'function' ? next(states[index]) : next;
        if (Object.is(value, states[index])) return;
        states[index] = value;
        requestRerender();
      };
      return [states[index], setValue];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in refs)) refs[index] = { current: initial };
      return refs[index];
    },
    useMemo(factory) { cursor++; return factory(); },
    useCallback(fn) { cursor++; return fn; },
    useEffect(fn, deps) {
      const index = cursor++;
      const previous = effects[index];
      if (previous !== undefined && !changed(previous.deps, deps)) return;
      pendingEffects.push({ index, fn, deps });
    },
  };

  return {
    react,
    mount(Component, nextProps) {
      component = Component;
      props = nextProps;
      render();
      return { tree: () => tree };
    },
  };
}

function findButton(node, label) {
  return findElement(node, element => element[0] === 'button' && element.slice(2).includes(label))?.props ?? null
}

function findElement(node, predicate) {
  if (!Array.isArray(node)) return null
  if (predicate(node)) return { props: node[1] ?? {} }
  for (const child of node.slice(2)) {
    const found = findElement(child, predicate)
    if (found !== null) return found
  }
  return null
}

async function settle() {
  for (let round = 0; round < 5; round++) {
    await new Promise(resolve => setTimeout(resolve, 0));
    for (let tick = 0; tick < 20; tick++) await Promise.resolve();
  }
}

test('opening the page reads the catalog with GET; only the refresh button posts', async () => {
  const calls = []
  const runtime = createHookRuntime()
  const { plugin } = loadClientModule(runtime.react, {
    fetch(url, options) {
      calls.push({ url, method: options.method })
      return Promise.resolve({
        ok: true,
        json: async () => ({
          ok: true,
          servers: [{ name: 'demo', state: 'connected', source: 'managed' }],
          tools: [{ name: 'mcp__demo__read', description: 'Read demo', server: 'demo' }],
        }),
      })
    },
    AbortController,
    setInterval() { return 1 },
    clearInterval() {},
  })
  let page
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') return { register() { return () => {} }, bind() { return key => key } }
      if (service === 'slots') {
        return {
          inject(_slot, callback) { return callback() },
          register(registration, component) {
            if (registration.name === 'plugins.row.config') page = component
            return () => {}
          },
        }
      }
      return undefined
    },
  })
  const form = {
    state: {
      status: 'ready',
      writable: true,
      revision: 1,
      value: { confirmPatterns: ['mcp__*'], exemptPatterns: [], toolOverrides: [] },
    },
    mutate: async () => true,
  }
  const mounted = runtime.mount(page, { t: key => key, view: 'page', form })
  await settle()
  assert.deepEqual(calls, [{ url: '/dsh-mcp-approval/tools', method: 'GET' }])

  const refresh = findButton(mounted.tree(), 'refresh')
  assert.ok(refresh && typeof refresh.onClick === 'function', 'refresh button must be rendered')
  refresh.onClick()
  await settle()
  assert.deepEqual(calls, [
    { url: '/dsh-mcp-approval/tools', method: 'GET' },
    { url: '/dsh-mcp-approval/refresh', method: 'POST' },
  ])
})

test('status polling pauses while the tab is hidden and resumes when visible', async () => {
  const calls = []
  const listeners = {}
  const document = {
    hidden: true,
    addEventListener(type, listener) { listeners[type] = listener },
    removeEventListener(type, listener) { if (listeners[type] === listener) delete listeners[type] },
  }
  let poll = null
  const runtime = createHookRuntime()
  const { plugin } = loadClientModule(runtime.react, {
    fetch(url, options) {
      calls.push({ url, method: options.method })
      return Promise.resolve({
        ok: true,
        json: async () => ({
          ok: true,
          servers: [{ name: 'demo', state: 'connected', source: 'managed' }],
          tools: [{ name: 'mcp__demo__read', description: 'Read demo', server: 'demo' }],
        }),
      })
    },
    AbortController,
    document,
    setInterval(callback) { poll = callback; return 1 },
    clearInterval() {},
  })
  let page
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') return { register() { return () => {} }, bind() { return key => key } }
      if (service === 'slots') {
        return {
          inject(_slot, callback) { return callback() },
          register(registration, component) {
            if (registration.name === 'plugins.row.config') page = component
            return () => {}
          },
        }
      }
      return undefined
    },
  })
  const form = {
    state: {
      status: 'ready',
      writable: true,
      revision: 1,
      value: { confirmPatterns: ['mcp__*'], exemptPatterns: [], toolOverrides: [] },
    },
    mutate: async () => true,
  }
  runtime.mount(page, { t: key => key, view: 'page', form })
  await settle()
  assert.equal(calls.length, 1, 'initial catalog load still runs while mounting')
  assert.equal(typeof poll, 'function')
  assert.equal(typeof listeners.visibilitychange, 'function')

  poll()
  await settle()
  assert.equal(calls.length, 1, 'a hidden tab must not poll')

  document.hidden = false
  listeners.visibilitychange()
  await settle()
  assert.equal(calls.length, 2, 'becoming visible polls immediately')

  poll()
  await settle()
  assert.equal(calls.length, 3)
})

test('server state metadata covers every shared manager state plus client-only states', () => {
  const expected = [...MANAGED_SERVER_STATES, 'unreachable', 'unknown'].sort()
  assert.deepEqual(Object.keys(SERVER_STATE_META).sort(), expected)
  assert.deepEqual(Object.keys(SERVER_EMPTY_HINT).sort(), expected)
  for (const state of expected) {
    assert.ok(SERVER_STATE_META[state].label, `missing label for ${state}`)
    assert.ok(SERVER_STATE_META[state].tone, `missing tone for ${state}`)
    assert.ok(SERVER_EMPTY_HINT[state], `missing empty hint for ${state}`)
  }
})

test('toggling a tool saves only the changed override field', async () => {
  const saveCalls = []
  const runtime = createHookRuntime()
  const { plugin } = loadClientModule(runtime.react, {
    fetch() {
      return Promise.resolve({
        ok: true,
        json: async () => ({
          ok: true,
          servers: [{ name: 'demo', state: 'connected', source: 'managed' }],
          tools: [{ name: 'mcp__demo__read', description: 'Read demo', server: 'demo' }],
        }),
      })
    },
    AbortController,
    setInterval() { return 1 },
    clearInterval() {},
  })
  let page
  plugin.apply({
    effect(callback) { return callback() },
    get(service) {
      if (service === 'locale') return { register() { return () => {} }, bind() { return key => key } }
      if (service === 'slots') {
        return {
          inject(_slot, callback) { return callback() },
          register(registration, component) {
            if (registration.name === 'plugins.row.config') page = component
            return () => {}
          },
        }
      }
      return undefined
    },
  })
  const form = {
    state: {
      status: 'ready',
      writable: true,
      revision: 3,
      value: { confirmPatterns: ['mcp__*'], exemptPatterns: [], toolOverrides: [] },
    },
    mutate: async (ops, revision) => {
      saveCalls.push({ ops, revision })
      return true
    },
  }
  const mounted = runtime.mount(page, { t: key => key, view: 'page', form })
  await settle()

  const toggle = findElement(mounted.tree(), element => element[0] === 'button' && element[1]?.role === 'switch')
  assert.ok(toggle && typeof toggle.props.onClick === 'function', 'tool switch must be rendered')
  toggle.props.onClick()
  await settle()
  assert.equal(saveCalls.length, 0)
  assert.ok(JSON.stringify(mounted.tree()).includes('unsaved'))

  const save = findButton(mounted.tree(), 'save')
  assert.ok(save && typeof save.onClick === 'function', 'save button must be rendered')
  save.onClick()
  await settle()
  assert.deepEqual(plain(saveCalls), [{
    ops: [{ op: 'set', path: ['toolOverrides'], value: [{ name: 'mcp__demo__read', mode: 'allow' }] }],
    revision: 3,
  }])
  assert.ok(JSON.stringify(mounted.tree()).includes('saved'))
})
