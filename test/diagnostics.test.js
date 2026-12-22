import assert from 'node:assert/strict'
import test from 'node:test'
import { createDiagnostics, describeError, diagnosticsFor, isDebugEnabled } from '../diagnostics.js'
import {
  apply,
  checkMcpConnectivity,
  listMcpServers,
  listMcpTools,
  refreshMcpCatalog,
} from '../index.js'

test('describeError and isDebugEnabled sanitize and parse inputs', () => {
  assert.equal(describeError(new Error('boom\nsecond')), 'Error: boom second')
  assert.equal(describeError('plain text'), 'plain text')
  assert.equal(describeError(null), 'unknown error')
  assert.equal(describeError(Object.assign(new Error(), { name: '' })), 'Error')
  const long = describeError(new Error('x'.repeat(400)))
  assert.equal(long.length, 300)
  assert.ok(long.endsWith('...'))

  assert.equal(isDebugEnabled({}), false)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: '' }), false)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: '0' }), false)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: 'false' }), false)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: 'OFF' }), false)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: '1' }), true)
  assert.equal(isDebugEnabled({ DSH_MCP_APPROVAL_DEBUG: 'debug' }), true)
})

test('createDiagnostics tracks per-stage counts and logs only in debug mode', () => {
  const logged = []
  const store = createDiagnostics({
    env: () => ({ DSH_MCP_APPROVAL_DEBUG: '1' }),
    log: line => logged.push(line),
  })
  store.record('stage', new Error('bad\nthing'), 'server=a')
  store.record('stage', new Error('again'))
  assert.deepEqual(store.snapshot(), {
    debugLogging: true,
    totalErrors: 2,
    errors: [{ stage: 'stage', message: 'Error: again', details: '', count: 2 }],
  })
  assert.deepEqual(logged, [
    '[dsh-mcp-approval] stage (server=a): Error: bad thing',
    '[dsh-mcp-approval] stage: Error: again',
  ])

  const quiet = createDiagnostics({
    env: () => ({}),
    log() { throw new Error('must not log when debug is off') },
  })
  quiet.record('stage', new Error('ignored'))
  assert.equal(quiet.snapshot().debugLogging, false)
  assert.equal(quiet.snapshot().totalErrors, 1)
  quiet.clear()
  assert.deepEqual(quiet.snapshot().errors, [])
  assert.equal(quiet.snapshot().totalErrors, 0)
})

test('swallowed host errors are recorded with their stage and context', async () => {
  const failingCtx = { get() { throw new Error('reload in progress') } }
  assert.deepEqual(listMcpServers(failingCtx), [])
  assert.ok(diagnosticsFor(failingCtx).snapshot().errors.some(
    entry => entry.stage === 'read-service' && /reload in progress/.test(entry.message),
  ))

  const listCtx = {
    get: name => (name === 'mcpManager'
      ? { list() { throw new Error('manager list failed') } }
      : undefined),
  }
  listMcpServers(listCtx)
  assert.ok(diagnosticsFor(listCtx).snapshot().errors.some(
    entry => entry.stage === 'mcp-manager.list' && entry.message.includes('manager list failed'),
  ))

  const toolsCtx = {
    get: name => (name === 'tools'
      ? { getAll() { throw new Error('tools unavailable') } }
      : undefined),
  }
  listMcpTools(toolsCtx)
  assert.ok(diagnosticsFor(toolsCtx).snapshot().errors.some(
    entry => entry.stage === 'tools.getAll' && entry.details === 'scope=global',
  ))

  const probeCtx = {
    get(name) {
      if (name !== 'mcpManager') return undefined
      return {
        list: () => [{ name: 'http', configured: true, status: { state: 'connected' } }],
        registrations: new Map([['http', { transport: 'streamable-http' }]]),
        async probe() { throw new Error('probe exploded') },
      }
    },
  }
  await checkMcpConnectivity(probeCtx, new Map())
  assert.ok(diagnosticsFor(probeCtx).snapshot().errors.some(
    entry => entry.stage === 'mcp-probe' && entry.details === 'server=http'
      && entry.message.includes('probe exploded'),
  ))

  const refreshCtx = {
    get(name) {
      if (name !== 'mcpManager') return undefined
      return {
        list: () => [{ name: 'broken', configured: true, status: { state: 'failed' } }],
        async restart() { throw new Error('restart failed') },
        async whenSettled() {},
      }
    },
  }
  await refreshMcpCatalog(refreshCtx, { timeoutMs: 0 })
  assert.ok(diagnosticsFor(refreshCtx).snapshot().errors.some(
    entry => entry.stage === 'mcp-restart' && entry.details === 'server=broken',
  ))

  // Each plugin context keeps its own records.
  assert.equal(diagnosticsFor(failingCtx).snapshot().errors.some(
    entry => entry.stage === 'mcp-probe',
  ), false)
})

test('debug mode adds a diagnostics snapshot to catalog route payloads', async () => {
  const previous = process.env.DSH_MCP_APPROVAL_DEBUG
  const originalWarn = console.warn
  console.warn = () => {}
  try {
    process.env.DSH_MCP_APPROVAL_DEBUG = '1'

    const registrations = []
    const manager = { list() { throw new Error('manager unavailable') } }
    const ctx = {
      on() {},
      effect(callback) { return callback() },
      inject(_names, callback) {
        callback({
          webServer: {
            register(route) {
              registrations.push(route)
              return () => {}
            },
          },
          get: service => ctx.get(service),
          effect: callback2 => callback2(),
        })
      },
      get(service) {
        return service === 'mcpManager' ? manager : undefined
      },
    }
    apply(ctx, {})
    assert.equal(registrations.length, 2)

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

    const debugResponse = response()
    await registrations[0].handler({ method: 'GET' }, debugResponse)
    assert.equal(debugResponse.status, 200)
    const debugBody = JSON.parse(debugResponse.body)
    assert.equal(debugBody.ok, true)
    assert.equal(debugBody.diagnostics.debugLogging, true)
    assert.ok(debugBody.diagnostics.errors.some(
      entry => entry.stage === 'mcp-manager.list' && entry.message.includes('manager unavailable'),
    ))

    delete process.env.DSH_MCP_APPROVAL_DEBUG
    const quietResponse = response()
    await registrations[0].handler({ method: 'GET' }, quietResponse)
    assert.equal(quietResponse.status, 200)
    const quietBody = JSON.parse(quietResponse.body)
    assert.equal('diagnostics' in quietBody, false)
    assert.deepEqual(Object.keys(quietBody).sort(), ['ok', 'servers', 'tools'])
  } finally {
    console.warn = originalWarn
    if (previous === undefined) delete process.env.DSH_MCP_APPROVAL_DEBUG
    else process.env.DSH_MCP_APPROVAL_DEBUG = previous
  }
})
