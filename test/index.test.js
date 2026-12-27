import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Config,
  DEFAULT_CONFIRM_PATTERNS,
  apply,
  checkMcpConnectivity,
  createGate,
  evaluatePreExecution,
  globMatch,
  isToolCovered,
  listMcpCatalog,
  listMcpServers,
  listMcpTools,
  refreshMcpCatalog,
  serverNameForTool,
  toolAlias,
} from '../index.js'

const ALLOW = Object.freeze({ kind: 'allow' })

function call(name, { args = {}, description = '' } = {}) {
  return {
    name,
    arguments: args,
    definition: { name, description },
  }
}

function decide(name, options = {}, config = {}, incoming = ALLOW) {
  return evaluatePreExecution(call(name, options), incoming, createGate(config))
}

function resolvedConfig(config) {
  return Object.fromEntries(Object.entries(config).map(([key, value]) => [
    key,
    value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value,
  ]))
}

test('Config defaults to every MCP tool and no exemptions', () => {
  const config = resolvedConfig(Config({}))
  assert.deepEqual([...config.confirmPatterns], [...DEFAULT_CONFIRM_PATTERNS])
  assert.deepEqual([...config.confirmPatterns], ['mcp__*'])
  assert.deepEqual([...config.exemptPatterns], [])
  assert.deepEqual([...config.toolOverrides], [])
})

test('Config accepts an explicit empty pattern list and rejects empty patterns', () => {
  assert.deepEqual([...resolvedConfig(Config({ confirmPatterns: [] })).confirmPatterns], [])
  assert.throws(() => Config({ confirmPatterns: [''] }))
  assert.throws(() => Config({ exemptPatterns: [''] }))
  assert.throws(() => Config({ toolOverrides: [{ name: 'mcp__server__tool' }] }))
  assert.throws(() => Config({ toolOverrides: [{ name: 'mcp__server__tool', mode: 'maybe' }] }))
  assert.throws(() => Config({ toolOverrides: [{ name: '', mode: 'ask' }] }))
})

test('Config fields are volatile and live policy reads reflect new values', async () => {
  let confirmPatterns = ['mcp__*']
  let toolOverrides = []
  const config = {
    confirmPatterns: { get: () => confirmPatterns },
    exemptPatterns: { get: () => [] },
    toolOverrides: { get: () => toolOverrides },
  }
  const handlers = {}
  apply({
    on(event, handler) { handlers[event] = handler },
  }, config)

  const next = async () => ALLOW
  assert.equal((await handlers['tools/pre-execute'](call('mcp__server__tool'), next)).kind, 'ask')
  confirmPatterns = []
  assert.equal(await handlers['tools/pre-execute'](call('mcp__server__tool'), next), ALLOW)
  toolOverrides = [{ name: 'mcp__server__tool', mode: 'ask' }]
  assert.equal((await handlers['tools/pre-execute'](call('mcp__server__tool'), next)).kind, 'ask')
})

test('globMatch supports anchored * and ? matching', () => {
  const cases = [
    ['*', '', true],
    ['*', 'anything', true],
    ['mcp__*', 'mcp__github__search', true],
    ['mcp__*', 'mcp_github__search', false],
    ['mcp__*', 'prefix_mcp__github', false],
    ['mcp__?__*', 'mcp__a__tool', true],
    ['mcp__?__*', 'mcp__ab__tool', false],
    ['mcp__?__*', 'mcp____tool', false],
    ['exact', 'exact', true],
    ['exact', 'exact_extra', false],
    ['exact', 'x_exact', false],
    ['a**b', 'ab', true],
    ['a**b', 'axyb', true],
    ['*a*b', 'aaab', true],
    ['*a*b', 'aaac', false],
    ['mcp__server__*', 'mcpXserver__tool', false],
  ]
  for (const [pattern, value, expected] of cases) {
    assert.equal(globMatch(pattern, value), expected, `${pattern} against ${value}`)
  }
})

test('toolAlias mirrors the single-underscore display names, including ambiguous server names', () => {
  assert.equal(toolAlias('mcp__demo__demo_check_health', ['demo']), 'mcp_demo_demo_check_health')
  assert.equal(toolAlias('mcp__my__server__tool', ['my', 'my__server']), 'mcp_my__server_tool')
  assert.equal(toolAlias('mcp__demo__demo_check_health', []), 'mcp_demo_demo_check_health')
  assert.equal(toolAlias('mcp__plain', []), 'mcp_plain')
  assert.equal(toolAlias('read', ['read']), 'read')
})

test('confirm and exempt patterns accept both displayed single-underscore and real canonical names', () => {
  const aliasGate = createGate({
    confirmPatterns: ['mcp_demo_*'],
    exemptPatterns: ['mcp_demo_demo_read_*'],
  }, { serverNames: ['demo'] })
  assert.equal(isToolCovered('mcp__demo__demo_write', aliasGate), true)
  assert.equal(isToolCovered('mcp__demo__demo_read_file', aliasGate), false)
  assert.equal(isToolCovered('mcp__other__write', aliasGate), false)

  const canonicalGate = createGate({
    confirmPatterns: ['mcp__demo__*'],
    exemptPatterns: ['mcp__demo__demo_read_*'],
  }, { serverNames: ['demo'] })
  assert.equal(isToolCovered('mcp__demo__demo_write', canonicalGate), true)
  assert.equal(isToolCovered('mcp__demo__demo_read_file', canonicalGate), false)

  const mixedGate = createGate({
    confirmPatterns: ['mcp__*'],
    exemptPatterns: ['mcp_demo_demo_list'],
  }, { serverNames: ['demo'] })
  assert.equal(isToolCovered('mcp__demo__demo_list', mixedGate), false)
  assert.equal(isToolCovered('mcp__demo__demo_delete', mixedGate), true)

  assert.equal(decide('mcp__demo__demo_check_health', {}, { confirmPatterns: ['mcp_demo_demo_check_health'] }).kind, 'ask')
  assert.equal(decide('mcp__demo__demo_check_health', {}, { confirmPatterns: ['mcp_demo_*'], exemptPatterns: ['mcp_demo_demo_*'] }), ALLOW)
})

test('ambiguous server names resolve aliases to the longest managed server prefix', () => {
  const gate = createGate({ confirmPatterns: ['mcp_my__server_*'] }, { serverNames: ['my', 'my__server'] })
  assert.equal(isToolCovered('mcp__my__server__tool', gate), true)
  assert.equal(isToolCovered('mcp__my__other', gate), false)
})

test('all MCP tools ask by default regardless of server, tool name, or description', () => {
  for (const [name, description] of [
    ['mcp__demo__demo_control_write', '[write] POST /api/control/write'],
    ['mcp__demo__demo_alarm_listActive', '[read] GET /api/alarm/listActive'],
    ['mcp__demo__demo_call_api', 'Call an arbitrary API route.'],
    ['mcp__github__search', 'Search GitHub repositories.'],
    ['mcp__my-server__anything', ''],
  ]) {
    const decision = decide(name, { description })
    assert.equal(decision.kind, 'ask', `${name} should ask`)
    const [server, tool] = name.slice('mcp__'.length).split('__')
    assert.match(decision.displayReason.en, /^Allow /)
    assert.match(decision.displayReason.zh, /^允许/)
    assert.match(decision.reason, /^MCP tool requires user approval: /)
    assert.ok(decision.displayReason.en.includes(server))
    assert.ok(decision.displayReason.en.includes(tool))
    assert.ok(decision.displayReason.zh.includes(server))
    assert.ok(decision.displayReason.zh.includes(tool))
  }
})

test('non-MCP tools pass by default', () => {
  for (const name of ['read', 'write', 'bash', 'run_code', 'knowledge_search']) {
    assert.equal(decide(name), ALLOW)
  }
})

test('confirmPatterns can target one MCP server or selected MCP tools', () => {
  const demoOnly = { confirmPatterns: ['mcp__demo__*'] }
  assert.equal(decide('mcp__demo__demo_control_write', {}, demoOnly).kind, 'ask')
  assert.equal(decide('mcp__github__create_issue', {}, demoOnly), ALLOW)

  const selected = { confirmPatterns: ['mcp__github__create_issue', 'mcp__db__drop_*'] }
  assert.equal(decide('mcp__github__create_issue', {}, selected).kind, 'ask')
  assert.equal(decide('mcp__db__drop_table', {}, selected).kind, 'ask')
  assert.equal(decide('mcp__db__read_table', {}, selected), ALLOW)
  assert.equal(decide('mcp__github__search', {}, selected), ALLOW)

  assert.equal(decide('mcp__github__search', {}, { confirmPatterns: [] }), ALLOW)
})

test('patterns match the full public tool name, including the mcp prefix', () => {
  const rawPattern = { confirmPatterns: ['demo_control_*'] }
  assert.equal(decide('mcp__demo__demo_control_write', {}, rawPattern), ALLOW)

  const fullPattern = { confirmPatterns: ['mcp__demo__demo_control_*'] }
  assert.equal(decide('mcp__demo__demo_control_write', {}, fullPattern).kind, 'ask')
})

test('exemptPatterns removes trusted tools from the confirmation set', () => {
  const config = {
    exemptPatterns: [
      'mcp__demo__demo_list',
      'mcp__demo__demo_surface',
      'mcp__demo__demo_*_read',
    ],
  }
  assert.equal(decide('mcp__demo__demo_list', {}, config), ALLOW)
  assert.equal(decide('mcp__demo__demo_surface', {}, config), ALLOW)
  assert.equal(decide('mcp__demo__demo_alarm_read', {}, config), ALLOW)
  assert.equal(decide('mcp__demo__demo_control_write', {}, config).kind, 'ask')
  assert.equal(decide('mcp__github__search', {}, config).kind, 'ask')

  assert.equal(decide('mcp__github__search', {}, { exemptPatterns: ['*'] }), ALLOW)
  assert.equal(
    decide('mcp__github__search', {}, { exemptPatterns: ['mcp__github__search'] }),
    ALLOW,
  )
  assert.equal(
    decide('mcp__github__create_issue', {}, { exemptPatterns: ['mcp__github__search'] }).kind,
    'ask',
    'an exemption must not broaden the default confirm set',
  )
})

test('a tool must be covered by confirmPatterns and not by exemptPatterns', () => {
  const gate = createGate({
    confirmPatterns: ['mcp__*'],
    exemptPatterns: ['mcp__github__*'],
  })
  assert.equal(isToolCovered('mcp__github__search', gate), false)
  assert.equal(isToolCovered('mcp__gitlab__search', gate), true)
  assert.equal(isToolCovered('read', gate), false)
})

test('toolOverrides take precedence over both pattern lists', () => {
  const gate = createGate({
    confirmPatterns: ['mcp__*'],
    exemptPatterns: ['mcp__trusted__*'],
    toolOverrides: [
      { name: 'mcp__trusted__dangerous', mode: 'ask' },
      { name: 'mcp__server__safe', mode: 'allow' },
    ],
  })
  assert.equal(isToolCovered('mcp__trusted__dangerous', gate), true)
  assert.equal(isToolCovered('mcp__server__safe', gate), false)
  assert.equal(isToolCovered('mcp__trusted__other', gate), false)
  assert.equal(isToolCovered('mcp__server__other', gate), true)

  const lastOverrideWins = createGate({
    toolOverrides: [
      { name: 'mcp__server__tool', mode: 'allow' },
      { name: 'mcp__server__tool', mode: 'ask' },
    ],
  })
  assert.equal(isToolCovered('mcp__server__tool', lastOverrideWins), true)

  const nativeOverride = createGate({
    confirmPatterns: [],
    toolOverrides: [{ name: 'pwsh', mode: 'ask' }],
  })
  assert.equal(isToolCovered('pwsh', nativeOverride), true)
})

test('toolOverrides keyed by the display alias apply to the real tool name', () => {
  const gate = createGate({
    confirmPatterns: ['mcp__*'],
    toolOverrides: [
      { name: 'mcp_demo_demo_read', mode: 'allow' },
      { name: 'mcp_my__server_run', mode: 'allow' },
    ],
  }, { serverNames: ['my__server'] })
  assert.equal(isToolCovered('mcp__demo__demo_read', gate), false)
  assert.equal(isToolCovered('mcp__my__server__run', gate), false)
  assert.equal(isToolCovered('mcp__my__server__other', gate), true)

  // When both spellings are configured, the real-name entry wins.
  const bothSpellings = createGate({
    toolOverrides: [
      { name: 'mcp_demo_demo_read', mode: 'ask' },
      { name: 'mcp__demo__demo_read', mode: 'allow' },
    ],
  })
  assert.equal(isToolCovered('mcp__demo__demo_read', bothSpellings), false)

  // Alias entries only resolve for the tool they alias.
  const unrelated = createGate({
    confirmPatterns: [],
    toolOverrides: [{ name: 'mcp_demo_demo_read', mode: 'ask' }],
  })
  assert.equal(isToolCovered('mcp__demo__other', unrelated), false)
})

test('existing non-allow decisions are returned unchanged', () => {
  for (const decision of [
    { kind: 'deny', reason: 'other policy' },
    { kind: 'cancel' },
    { kind: 'ask', reason: 'another policy asked first' },
  ]) {
    const result = decide(
      'mcp__demo__demo_control_write',
      { description: '[write]' },
      {},
      decision,
    )
    assert.equal(result, decision)
  }
})

test('approval prompts summarize safe target fields and omit other arguments', () => {
  const decision = decide('mcp__demo__demo_control_write', {
    args: {
      fileName: 'report.csv',
      items: [{ detail: 'point-1', value: '42' }],
      password: 'top-secret-password',
      body: { token: 'hidden-token' },
    },
  })
  const rendered = JSON.stringify(decision)
  assert.match(decision.displayReason.en, /^Allow demo to call demo_control_write \(write\)\?/)
  assert.match(decision.displayReason.zh, /^允许 demo 调用 demo_control_write（写入操作）？/)
  assert.match(decision.displayReason.en, /Target: fileName=report\.csv · items\[1\]/)
  assert.match(decision.displayReason.zh, /目标：fileName=report\.csv · items\[1\]/)
  assert.match(decision.displayReason.en, /; 2 more arguments hidden$/)
  assert.match(decision.displayReason.zh, /；另有 2 个参数未展示$/)
  assert.doesNotMatch(rendered, /top-secret-password|hidden-token|point-1|detail/)
  assert.doesNotMatch(decision.reason, /report\.csv|42/)

  const api = decide('mcp__any__call_api', {
    args: {
      protocol: 'https',
      method: 'POST',
      path: '/api/control/write',
      body: { password: 'hidden-password', value: '99' },
    },
  })
  assert.match(api.displayReason.en, /^Allow any to call call_api \(write\)\?/)
  assert.match(api.displayReason.en, /Target: protocol=https · method=POST · path=\/api\/control\/write · body\.value=99$/)
  assert.doesNotMatch(api.displayReason.en, /more arguments? hidden/)
  assert.match(api.displayReason.en, /protocol=https/)
  assert.match(api.displayReason.en, /method=POST/)
  assert.match(api.displayReason.en, /path=\/api\/control\/write/)
  assert.doesNotMatch(JSON.stringify(api), /hidden-password/)
})

test('approval prompts flatten nested query and body arguments', () => {
  const page = decide('mcp__gateway__gateway_device_pageDevice', {
    args: { gateway: '172.19.165.70:9082', query: { page: 1, size: 100 } },
  })
  assert.match(page.displayReason.en, /^Allow gateway to call gateway_device_pageDevice \(call\)\?/)
  assert.match(page.displayReason.en, /Target: gateway=172\.19\.165\.70:9082 · query\.page=1 · query\.size=100$/)
  assert.match(page.displayReason.zh, /目标：gateway=172\.19\.165\.70:9082 · query\.page=1 · query\.size=100$/)
  assert.doesNotMatch(page.displayReason.en, /hidden/)

  const scan = decide('mcp__gateway__gateway_deviceScan_start', {
    args: {
      body: {
        protocol: 'ModBus.TCP',
        subnets: ['172.19.160.0/20'],
        options: { unitIds: '1', requestTimeoutMs: 1000 },
      },
      gateway: '172.19.165.70:9082',
    },
  })
  assert.match(scan.displayReason.en, /Target: body\.protocol=ModBus\.TCP · body\.subnets\[1\] · body\.options\.unitIds=1 · body\.options\.requestTimeoutMs=1000 · gateway=172\.19\.165\.70:9082$/)
  assert.doesNotMatch(scan.displayReason.en, /hidden/)
})

test('approval prompts omit sensitive keys at every nesting level', () => {
  const decision = decide('mcp__demo__generic', {
    args: {
      apiKey: 'secret-api-key',
      query: { token: 'nested-token', deviceId: 'dev-1', authorization: 'Bearer xyz' },
      headers: { 'X-Api-Key': 'header-key' },
      session: { id: 'sess-1' },
    },
  })
  const rendered = JSON.stringify(decision)
  assert.match(decision.displayReason.en, /Target: query\.deviceId=dev-1/)
  assert.doesNotMatch(rendered, /secret-api-key|nested-token|Bearer xyz|header-key|sess-1/)
  assert.match(decision.displayReason.en, /; 3 more arguments hidden$/)
  assert.match(decision.displayReason.zh, /；另有 3 个参数未展示$/)
})

test('approval prompts label the action from tool name, HTTP method, or description tag', () => {
  const read = decide('mcp__demo__demo_alarm_listActive', { args: { id: 'active' } })
  assert.match(read.displayReason.en, /^Allow demo to call demo_alarm_listActive \(read\)\?/)
  assert.match(read.displayReason.zh, /（读取操作）？/)

  const removed = decide('mcp__gateway__delete_device', { args: { id: 'demo-01' } })
  assert.match(removed.displayReason.en, /^Allow gateway to call delete_device \(delete\)\?/)
  assert.match(removed.displayReason.zh, /^允许 gateway 调用 delete_device（删除操作）？/)

  const methodDelete = decide('mcp__demo__generic', { args: { method: 'DELETE' } })
  assert.match(methodDelete.displayReason.en, /\(delete\)\?/)

  const tagOnly = decide('mcp__demo__generic', { description: '[write] does things' })
  assert.match(tagOnly.displayReason.en, /\(write\)\?/)

  const fallback = decide('mcp__demo__generic', {})
  assert.match(fallback.displayReason.en, /\(call\)\?/)
})

test('approval prompts fall back to the full tool name when it cannot be split', () => {
  const decision = decide('mcp__broken', { args: { id: 7 } })
  assert.match(decision.displayReason.en, /^Allow MCP tool mcp__broken \(call\)\? Target: id=7$/)
  assert.match(decision.displayReason.zh, /^允许调用 MCP 工具 mcp__broken（调用操作）？目标：id=7$/)
})

test('approval prompts count arguments beyond the displayed field limit', () => {
  const decision = decide('mcp__demo__demo_control_write', {
    args: {
      method: 'POST', path: '/a', protocol: 'https', protocolName: 'HTTPS',
      jobId: 'j1', fileName: 'a.csv', id: '9',
    },
  })
  assert.match(decision.displayReason.en, /Target: method=POST · path=\/a · protocol=https · protocolName=HTTPS · jobId=j1; 2 more arguments hidden$/)
  assert.match(decision.displayReason.zh, /；另有 2 个参数未展示$/)
})

test('approval summaries are bounded and sanitize control and formatting characters', () => {
  const decision = decide('mcp__demo__demo_control_write', {
    args: { name: `line one\nline two\u0007\u202e${'x'.repeat(200)}`, id: 42 },
  })
  assert.doesNotMatch(decision.displayReason.en, /[\n\u0007\u202e]/)
  assert.ok(decision.displayReason.en.length < 400)
  assert.match(decision.displayReason.en, /id=42/)
  assert.match(decision.displayReason.en, /\.\.\./)
  assert.doesNotMatch(decision.displayReason.en, /hidden/)
})

test('apply registers a prepended policy that preserves the next listener decision', async () => {
  const handlers = {}
  const ctx = {
    on(event, handler, options) {
      handlers[event] = { handler, options }
    },
  }
  apply(ctx, {})

  assert.equal(handlers['tools/pre-execute'].options.prepend, true)
  let nextCalls = 0
  const next = async () => {
    nextCalls++
    return ALLOW
  }
  const denied = { kind: 'deny', reason: 'blocked by another policy' }

  const preserved = await handlers['tools/pre-execute'].handler(
    call('mcp__demo__demo_control_write'),
    async () => denied,
  )
  assert.equal(preserved, denied)

  const asked = await handlers['tools/pre-execute'].handler(
    call('mcp__github__search'),
    next,
  )
  assert.equal(asked.kind, 'ask')
  assert.equal(nextCalls, 1)

  const listed = await handlers['tools/pre-execute'].handler(
    call('mcp__demo__demo_list'),
    async () => ALLOW,
  )
  assert.equal(listed.kind, 'ask', 'demo_list is not special without an explicit exemption')
})

test('apply passes live managed server names to the policy gate for alias patterns', async () => {
  const handlers = {}
  const views = [
    { name: 'my', configured: true, status: { state: 'connected', toolCount: 1 } },
    { name: 'my__server', configured: true, status: { state: 'connected', toolCount: 1 } },
  ]
  apply({
    on(event, handler) { handlers[event] = handler },
    get(service) {
      if (service === 'mcpManager') return { list: () => views }
      return undefined
    },
  }, { confirmPatterns: ['mcp_my__server_*'] })
  const next = async () => ALLOW
  assert.equal((await handlers['tools/pre-execute'](call('mcp__my__server__tool'), next)).kind, 'ask')
  assert.equal(await handlers['tools/pre-execute'](call('mcp__my__other'), next), ALLOW)
})

function createCatalogContext({
  globalTools = [],
  agentTools = [],
  throwOnAgent = false,
  servers = undefined,
  throwOnManager = false,
} = {}) {
  const registrations = []
  const agent = { id: 'agent-1' }
  return {
    registrations,
    on() {},
    get(service) {
      if (service === 'tools') {
        return {
          getAll(scope) {
            if (scope !== undefined) {
              if (throwOnAgent) throw new Error('agent scope unavailable')
              return agentTools
            }
            return globalTools
          },
        }
      }
      if (service === 'agents') return { list: () => [agent] }
      if (service === 'mcpManager') {
        return {
          list() {
            if (throwOnManager) throw new Error('manager unavailable')
            return servers
          },
        }
      }
      if (service === 'webServer') {
        return {
          register(route) {
            registrations.push(route)
            return () => {}
          },
        }
      }
      return undefined
    },
    inject(dependencies, callback) {
      if (dependencies.includes('webServer')) callback(this)
    },
    effect(callback) {
      return callback()
    },
  }
}

test('listMcpTools collects global and per-agent MCP tools with bounded descriptions', () => {
  const ctx = createCatalogContext({
    globalTools: [
      { name: 'pwsh', description: 'native tool' },
      { name: 'mcp__github__search', description: 'Search GitHub.\n\nSecond paragraph' },
      { name: 'mcp__zulu__tool', description: 'Z tool' },
    ],
    agentTools: [
      { name: 'mcp__github__search', description: 'Search GitHub from agent.' },
      { name: 'mcp__alpha__hidden', description: `Do it\u0007\u202e${'x'.repeat(400)}` },
      { name: 'read', description: 'native' },
    ],
  })
  const tools = listMcpTools(ctx)
  assert.deepEqual(tools.map(tool => tool.name), [
    'mcp__alpha__hidden',
    'mcp__github__search',
    'mcp__zulu__tool',
  ])
  assert.deepEqual(tools.map(tool => tool.server), ['alpha', 'github', 'zulu'])
  assert.equal(tools.find(tool => tool.name === 'mcp__github__search').description, 'Search GitHub from agent.')
  assert.ok(tools.find(tool => tool.name === 'mcp__alpha__hidden').description.length <= 220)
  assert.doesNotMatch(JSON.stringify(tools), /[\u0007\u202e]/)
})

test('listMcpTools tolerates an unavailable tool root or agent scope', () => {
  const ctx = createCatalogContext({
    globalTools: [{ name: 'mcp__server__tool', description: 'Visible' }],
    throwOnAgent: true,
  })
  assert.deepEqual(listMcpTools(ctx), [{
    name: 'mcp__server__tool', description: 'Visible', server: 'server',
  }])
  assert.deepEqual(listMcpTools({ get: () => undefined }), [])
})

test('serverNameForTool uses managed names, longest prefix, and a fallback for static servers', () => {
  assert.equal(serverNameForTool('mcp__github__search', ['github']), 'github')
  assert.equal(serverNameForTool('mcp__my__server__tool', ['my', 'my__server']), 'my__server')
  assert.equal(serverNameForTool('mcp__my-server__read', []), 'my-server')
  assert.equal(serverNameForTool('mcp__alpha__normalized_' + 'x'.repeat(40) + '_abcdef123456', ['alpha']), 'alpha')
  assert.equal(serverNameForTool('mcp__plain', []), 'plain')
  assert.equal(serverNameForTool('read', ['read']), null)
  assert.equal(serverNameForTool('mcp__', []), null)
})

test('listMcpServers reflects manager status and omits retained removed entries', () => {
  const ctx = createCatalogContext({
    servers: [
      { name: 'alpha', configured: true, status: { state: 'connected', toolCount: 2, connectedAt: 1 } },
      { name: 'beta', configured: true, status: { state: 'reconnecting', attempt: 2, lastError: 'secret' } },
      { name: 'gamma', configured: true, status: { state: 'waiting-credentials', lastError: 'secret' } },
      { name: 'delta', configured: true, status: { state: 'waiting-authorization', reason: 'expired', lastError: 'secret' } },
      { name: 'epsilon', configured: true, status: { state: 'disabled' } },
      { name: 'zeta', configured: true, status: { state: 'failed', reason: 'gave-up', lastError: 'secret' } },
      { name: 'eta', configured: true, status: { state: 'closed', result: { closeConfirmed: true } } },
      { name: 'theta', configured: true, status: { state: 'unexpected-state' } },
      { name: 'removed', configured: false, status: { state: 'failed', reason: 'cleanup', result: { closeConfirmed: false } } },
      { name: 'alpha', configured: true, status: { state: 'disabled' } },
      { name: '', configured: true, status: { state: 'connected' } },
    ],
  })
  assert.deepEqual(listMcpServers(ctx), [
    { name: 'alpha', state: 'connected', online: true, configured: true, source: 'managed' },
    { name: 'beta', state: 'reconnecting', online: false, configured: true, source: 'managed' },
    { name: 'gamma', state: 'waiting-credentials', online: false, configured: true, source: 'managed' },
    { name: 'delta', state: 'waiting-authorization', online: false, configured: true, source: 'managed' },
    { name: 'epsilon', state: 'disabled', online: false, configured: true, source: 'managed' },
    { name: 'zeta', state: 'failed', online: false, configured: true, source: 'managed' },
    { name: 'eta', state: 'closed', online: false, configured: true, source: 'managed' },
    { name: 'theta', state: 'unknown', online: false, configured: true, source: 'managed' },
  ])
  assert.doesNotMatch(JSON.stringify(listMcpServers(ctx)), /secret/)
})

test('listMcpServers tolerates a missing, failing, or malformed manager', () => {
  assert.deepEqual(listMcpServers({ get: () => undefined }), [])
  assert.deepEqual(listMcpServers(createCatalogContext({ throwOnManager: true })), [])
  assert.deepEqual(listMcpServers(createCatalogContext({ servers: 'not-an-array' })), [])
})

test('listMcpCatalog joins tools to managed servers and keeps offline servers visible', () => {
  const ctx = createCatalogContext({
    servers: [
      { name: 'alpha', configured: true, status: { state: 'connected', toolCount: 2 } },
      { name: 'offline', configured: true, status: { state: 'failed', reason: 'reconnect-disabled' } },
    ],
    globalTools: [
      { name: 'mcp__alpha__read', description: 'Read alpha' },
      { name: 'mcp__alpha__truncated_' + 'x'.repeat(40) + '_abcdef123456', description: 'Long alpha name' },
      { name: 'mcp__offline__stale', description: 'Still registered' },
      { name: 'mcp__orphan__ping', description: 'Static server tool' },
      { name: 'read', description: 'Native' },
    ],
  })
  const catalog = listMcpCatalog(ctx)
  assert.deepEqual(catalog.servers, [
    { name: 'alpha', state: 'connected', online: true, configured: true, source: 'managed' },
    { name: 'offline', state: 'failed', online: false, configured: true, source: 'managed' },
    { name: 'orphan', state: 'connected', online: true, configured: false, source: 'tools' },
  ])
  assert.deepEqual(catalog.tools.map(tool => [tool.name, tool.server]), [
    ['mcp__alpha__read', 'alpha'],
    ['mcp__alpha__truncated_' + 'x'.repeat(40) + '_abcdef123456', 'alpha'],
    ['mcp__offline__stale', 'offline'],
    ['mcp__orphan__ping', 'orphan'],
  ])
})

test('listMcpCatalog discovers servers from static tool names when no manager exists', () => {
  const ctx = createCatalogContext({
    globalTools: [
      { name: 'mcp__zulu__tool', description: 'Z' },
      { name: 'mcp__alpha__tool', description: 'A' },
    ],
  })
  const catalog = listMcpCatalog(ctx)
  assert.deepEqual(catalog.servers, [
    { name: 'alpha', state: 'connected', online: true, configured: false, source: 'tools' },
    { name: 'zulu', state: 'connected', online: true, configured: false, source: 'tools' },
  ])
  assert.deepEqual(catalog.tools.map(tool => tool.server), ['alpha', 'zulu'])
})

test('checkMcpConnectivity probes only connected Streamable HTTP servers and overlays an unreachable state', async () => {
  const servers = [
    { name: 'registered-http', configured: true, status: { state: 'connected', toolCount: 2 } },
    { name: 'registered-stdio', configured: true, status: { state: 'connected', toolCount: 1 } },
    { name: 'configured-http', configured: true, status: { state: 'connected', toolCount: 1 } },
    { name: 'configured-stdio', configured: true, status: { state: 'connected', toolCount: 1 } },
    { name: 'failed-http', configured: true, status: { state: 'failed', reason: 'gave-up' } },
    { name: 'unknown-transport', configured: true, status: { state: 'connected', toolCount: 1 } },
  ]
  const probes = []
  const manager = {
    list: () => servers,
    registrations: new Map([
      ['registered-http', { transport: 'streamable-http' }],
      ['registered-stdio', { transport: 'stdio' }],
      ['failed-http', { transport: 'streamable-http' }],
    ]),
    config: {
      servers: {
        get: () => ({
          'configured-http': { transport: 'streamable-http' },
          'configured-stdio': { transport: 'stdio' },
        }),
      },
    },
    async probe(name, options) {
      probes.push({ name, options })
      return name === 'configured-http' ? { ok: true } : { ok: false, stage: 'connect' }
    },
  }
  const ctx = managedContext(servers, manager, [
    { name: 'mcp__registered-http__stale', description: 'Residual tool' },
  ])
  const unreachable = new Map([['removed', false]])

  await checkMcpConnectivity(ctx, unreachable, { timeoutMs: 321 })
  assert.deepEqual(probes.map(probe => probe.name).sort(), ['configured-http', 'registered-http'])
  for (const probe of probes) {
    assert.deepEqual(probe.options, { timeoutMs: 321, maxPages: 1, maxToolNames: 1 })
  }
  assert.deepEqual([...unreachable], [['registered-http', false]])

  const catalog = listMcpCatalog(ctx, unreachable)
  assert.deepEqual(catalog.servers.map(server => [server.name, server.state, server.online]), [
    ['registered-http', 'unreachable', false],
    ['registered-stdio', 'connected', true],
    ['configured-http', 'connected', true],
    ['configured-stdio', 'connected', true],
    ['failed-http', 'failed', false],
    ['unknown-transport', 'connected', true],
  ])
  assert.equal(catalog.tools.some(tool => tool.name === 'mcp__registered-http__stale'), true)

  manager.probe = async () => { throw new Error('configuration is changing') }
  await checkMcpConnectivity(ctx, unreachable)
  assert.equal(unreachable.get('registered-http'), false, 'an inconclusive probe keeps the prior marker')

  manager.probe = async () => ({ ok: true })
  await checkMcpConnectivity(ctx, unreachable)
  assert.equal(unreachable.size, 0, 'a successful probe restores trust in the manager status')
  assert.equal(listMcpServers(ctx, unreachable).every(server => server.state !== 'unreachable'), true)

  servers[0].status = { state: 'reconnecting', attempt: 1 }
  manager.probe = async name => ({ ok: name === 'configured-http' })
  await checkMcpConnectivity(ctx, unreachable)
  assert.equal(unreachable.size, 0, 'non-connected servers use the manager state directly')
})

test('catalog route verifies connected HTTP servers, caches for the poll interval, and rechecks on forced refresh', async () => {
  const servers = [
    { name: 'http', configured: true, status: { state: 'connected', toolCount: 1 } },
  ]
  const probes = []
  let healthy = false
  const manager = {
    list: () => servers,
    registrations: new Map([['http', { transport: 'streamable-http' }]]),
    async probe(name, options) {
      probes.push({ name, options })
      return { ok: healthy, stage: healthy ? undefined : 'connect' }
    },
    async restart() {
      throw new Error('connected servers should not be restarted by the health check')
    },
  }
  const ctx = managedContext(servers, manager, [
    { name: 'mcp__http__read', description: 'Residual while unreachable' },
  ])
  apply(ctx, {})

  function response() {
    return {
      status: undefined,
      headers: undefined,
      body: undefined,
      writeHead(status, headers) {
        this.status = status
        this.headers = headers
      },
      end(body) {
        this.body = body
      },
    }
  }

  const route = ctx.registrations[0]
  const first = response()
  await route.handler({ method: 'GET' }, first)
  assert.equal(first.status, 200)
  assert.equal(probes.length, 1)
  assert.equal(probes[0].name, 'http')
  assert.equal(probes[0].options.timeoutMs, 3000)
  assert.deepEqual(JSON.parse(first.body).servers, [{
    name: 'http', state: 'unreachable', online: false, configured: true, source: 'managed',
  }])

  const cached = response()
  await route.handler({ method: 'GET' }, cached)
  assert.equal(probes.length, 1, 'polling within the interval reuses the last verification')
  assert.deepEqual(JSON.parse(cached.body).servers, JSON.parse(first.body).servers)

  healthy = true
  const refreshed = response()
  await ctx.registrations[1].handler({ method: 'POST' }, refreshed)
  assert.equal(refreshed.status, 200)
  assert.equal(probes.length, 2, 'an explicit refresh forces a fresh verification')
  assert.deepEqual(JSON.parse(refreshed.body).servers, [{
    name: 'http', state: 'connected', online: true, configured: true, source: 'managed',
  }])
})

test('concurrent forced refreshes share one connectivity probe', async () => {
  const servers = [{ name: 'http', configured: true, status: { state: 'connected', toolCount: 1 } }]
  const probes = []
  let release
  const gate = new Promise(resolve => { release = resolve })
  const manager = {
    list: () => servers,
    registrations: new Map([['http', { transport: 'streamable-http' }]]),
    async probe(name) {
      probes.push(name)
      await gate
      return { ok: true }
    },
  }
  const ctx = managedContext(servers, manager, [])
  apply(ctx, {})
  const response = () => ({ writeHead() {}, end() {} })
  const refresh = ctx.registrations[1]
  const first = refresh.handler({ method: 'POST' }, response())
  const second = refresh.handler({ method: 'POST' }, response())
  await new Promise(resolve => setTimeout(resolve, 0))
  release()
  await Promise.all([first, second])
  assert.equal(probes.length, 1)
})

test('apply registers an authenticated read-only catalog route and a separate refresh route', async () => {
  const ctx = createCatalogContext({
    servers: [{ name: 'server', configured: true, status: { state: 'connected', toolCount: 1 } }],
    globalTools: [{ name: 'mcp__server__tool', description: 'Visible' }],
  })
  apply(ctx, {})
  assert.equal(ctx.registrations.length, 2)
  const route = ctx.registrations[0]
  const refreshRoute = ctx.registrations[1]
  assert.equal(route.kind, 'exact')
  assert.equal(route.path, '/dsh-mcp-approval/tools')
  assert.equal(refreshRoute.kind, 'exact')
  assert.equal(refreshRoute.path, '/dsh-mcp-approval/refresh')

  function response() {
    return {
      status: undefined,
      headers: undefined,
      body: undefined,
      writeHead(status, headers) {
        this.status = status
        this.headers = headers
      },
      end(body) {
        this.body = body
      },
    }
  }

  const ok = response()
  await route.handler({ method: 'GET' }, ok)
  assert.equal(ok.status, 200)
  assert.equal(ok.headers['cache-control'], 'private, no-store')
  assert.deepEqual(JSON.parse(ok.body), {
    ok: true,
    servers: [{
      name: 'server', state: 'connected', online: true, configured: true, source: 'managed',
    }],
    tools: [{ name: 'mcp__server__tool', description: 'Visible', server: 'server' }],
  })

  const refused = response()
  await route.handler({ method: 'POST' }, refused)
  assert.equal(refused.status, 405)
  assert.equal(refused.headers.allow, 'GET')
  assert.equal(JSON.parse(refused.body).error.code, 'method-not-allowed')

  const refreshed = response()
  await refreshRoute.handler({ method: 'POST' }, refreshed)
  assert.equal(refreshed.status, 200)
  assert.equal(refreshed.headers['cache-control'], 'private, no-store')
  assert.deepEqual(JSON.parse(refreshed.body), JSON.parse(ok.body))

  const refreshRefused = response()
  await refreshRoute.handler({ method: 'GET' }, refreshRefused)
  assert.equal(refreshRefused.status, 405)
  assert.equal(refreshRefused.headers.allow, 'POST')
  assert.equal(JSON.parse(refreshRefused.body).error.code, 'method-not-allowed')
})

test('apply waits for webServer through inject so the catalog route survives a live reload', async () => {
  const base = createCatalogContext({
    servers: [{ name: 'server', configured: true, status: { state: 'connected', toolCount: 1 } }],
    globalTools: [{ name: 'mcp__server__tool', description: 'Visible' }],
  })
  let dependencies
  const delayedContext = {
    on: base.on,
    effect: base.effect,
    get(service) {
      return service === 'webServer' ? undefined : base.get(service)
    },
    inject(requested, callback) {
      dependencies = requested
      assert.equal(base.registrations.length, 0, 'no route can exist before webServer is provided')
      callback({
        webServer: base.get('webServer'),
        get: base.get,
        effect: base.effect,
      })
    },
  }
  apply(delayedContext, {})
  assert.deepEqual(dependencies, ['webServer'])
  assert.equal(base.registrations.length, 2)
  assert.deepEqual(base.registrations.map(route => route.path), [
    '/dsh-mcp-approval/tools',
    '/dsh-mcp-approval/refresh',
  ])
  const response = {
    status: undefined,
    headers: undefined,
    body: undefined,
    writeHead(status, headers) { this.status = status; this.headers = headers },
    end(body) { this.body = body },
  }
  await base.registrations[0].handler({ method: 'GET' }, response)
  assert.equal(response.status, 200)
  assert.deepEqual(JSON.parse(response.body).servers, [{
    name: 'server', state: 'connected', online: true, configured: true, source: 'managed',
  }])
})

function managedContext(servers, manager, globalTools = []) {
  const base = createCatalogContext({ servers, globalTools })
  return {
    ...base,
    get(service) {
      return service === 'mcpManager' ? manager : base.get(service)
    },
  }
}

test('refreshMcpCatalog restarts failed, closed, or reconnecting servers and waits for settlement', async () => {
  const servers = [
    { name: 'connected', configured: true, status: { state: 'connected', toolCount: 1 } },
    { name: 'failed', configured: true, status: { state: 'failed', reason: 'gave-up' } },
    { name: 'closed', configured: true, status: { state: 'closed', result: { closeConfirmed: true } } },
    { name: 'disabled', configured: true, status: { state: 'disabled' } },
    { name: 'reconnecting', configured: true, status: { state: 'reconnecting', attempt: 2 } },
    { name: 'waiting', configured: true, status: { state: 'waiting-credentials', lastError: 'private' } },
    { name: 'removed', configured: false, status: { state: 'failed', reason: 'cleanup' } },
  ]
  const restarted = []
  let settledSignal
  const manager = {
    list() { return servers },
    async restart(name) {
      restarted.push(name)
      const server = servers.find(entry => entry.name === name)
      server.status = { state: 'connected', toolCount: 1 }
    },
    async whenSettled(signal) {
      settledSignal = signal
      return []
    },
  }
  const ctx = managedContext(servers, manager, [
    { name: 'mcp__failed__recovered', description: 'Back online' },
  ])
  const catalog = await refreshMcpCatalog(ctx, { timeoutMs: 200 })
  assert.deepEqual(restarted, ['failed', 'closed', 'reconnecting'])
  assert.ok(settledSignal instanceof AbortSignal)
  assert.equal(catalog.servers.find(server => server.name === 'failed').state, 'connected')
  assert.equal(catalog.servers.find(server => server.name === 'closed').state, 'connected')
  assert.equal(catalog.servers.find(server => server.name === 'reconnecting').state, 'connected')
  assert.equal(catalog.servers.find(server => server.name === 'disabled').state, 'disabled')
  assert.equal(catalog.tools.find(tool => tool.name === 'mcp__failed__recovered').server, 'failed')
})

test('refreshMcpCatalog continues after a restart error and a failed settlement wait', async () => {
  const servers = [
    { name: 'stuck', configured: true, status: { state: 'failed', reason: 'cleanup' } },
    { name: 'retry', configured: true, status: { state: 'failed', reason: 'gave-up' } },
  ]
  const manager = {
    list() { return servers },
    async restart(name) {
      if (name === 'stuck') throw new Error('cleanup is incomplete')
      servers.find(server => server.name === 'retry').status = { state: 'connected', toolCount: 0 }
    },
    async whenSettled() { throw new Error('wait interrupted') },
  }
  const ctx = managedContext(servers, manager)
  const catalog = await refreshMcpCatalog(ctx)
  assert.deepEqual(catalog.servers.map(server => [server.name, server.state]), [
    ['stuck', 'failed'],
    ['retry', 'connected'],
  ])
})

test('refreshMcpCatalog bounds its connection wait and still returns the catalog', async () => {
  const servers = [
    { name: 'slow', configured: true, status: { state: 'failed', reason: 'gave-up' } },
  ]
  let aborted = false
  const manager = {
    list() { return servers },
    async restart() {
      servers[0].status = { state: 'connecting', attempt: 0 }
    },
    whenSettled(signal) {
      return new Promise(resolve => {
        signal.addEventListener('abort', () => {
          aborted = true
          resolve(['slow'])
        }, { once: true })
      })
    },
  }
  const ctx = managedContext(servers, manager)
  const started = Date.now()
  const catalog = await refreshMcpCatalog(ctx, { timeoutMs: 30 })
  assert.equal(aborted, true)
  assert.ok(Date.now() - started < 1000)
  assert.equal(catalog.servers[0].state, 'connecting')
  assert.equal(catalog.servers[0].online, false)
})
