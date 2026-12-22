/**
 * Host HTTP routes serving the configuration page: the MCP catalog and the
 * reconnect/refresh endpoint. Both rely on the DSH Web host for authentication.
 */

import { diagnosticsFor, isDebugEnabled } from './diagnostics.js'
import { injectWebServer, registerExactRoute } from './mcp-host-adapter.js'
import { checkMcpConnectivity, listMcpCatalog, refreshMcpCatalog } from './catalog.js'

const TOOL_CATALOG_PATH = '/dsh-mcp-approval/tools'
const REFRESH_CATALOG_PATH = '/dsh-mcp-approval/refresh'
const CONNECTIVITY_CHECK_INTERVAL_MS = 10_000

function writeJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  })
  res.end(JSON.stringify(payload))
}

/** Attach the diagnostics snapshot to route payloads only in debug mode. */
function withDiagnostics(store, payload) {
  return isDebugEnabled() ? { ...payload, diagnostics: store.snapshot() } : payload
}

export function registerToolCatalogRoute(ctx) {
  const diagnostics = diagnosticsFor(ctx)
  // webServer can become available after this plugin activates, especially
  // during a live reload, so wait for it through the host adapter.
  injectWebServer(ctx, ({ webServer, webCtx }) => {
    const unreachable = new Map()
    let lastConnectivityCheck = 0
    let pendingConnectivityCheck
    async function verifyConnectivity(force = false) {
      if (pendingConnectivityCheck !== undefined) {
        const pending = pendingConnectivityCheck
        await pending.promise
        // A forced call can share an in-flight forced check; an in-flight
        // read-only check does not satisfy a forced call, which still clears
        // stale markers and re-probes below.
        if (pending.force || !force) return
      }
      if (!force && Date.now() - lastConnectivityCheck < CONNECTIVITY_CHECK_INTERVAL_MS) return
      if (force) unreachable.clear()
      const check = { force }
      check.promise = checkMcpConnectivity(ctx, unreachable)
        .catch((error) => {
          diagnostics.record('connectivity-check', error)
        })
        .finally(() => {
          lastConnectivityCheck = Date.now()
          if (pendingConnectivityCheck === check) pendingConnectivityCheck = undefined
        })
      pendingConnectivityCheck = check
      await check.promise
    }
    registerExactRoute(webCtx, webServer, {
      path: TOOL_CATALOG_PATH,
      async handler(req, res) {
        if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
          writeJson(res, 405, withDiagnostics(diagnostics, {
            ok: false,
            error: { code: 'method-not-allowed', message: 'Use GET for the tool catalog.' },
          }), { allow: 'GET' })
          return
        }
        try {
          await verifyConnectivity()
          const catalog = listMcpCatalog(ctx, unreachable)
          writeJson(res, 200, withDiagnostics(diagnostics, { ok: true, servers: catalog.servers, tools: catalog.tools }))
        } catch (error) {
          diagnostics.record('catalog-route', error)
          writeJson(res, 500, withDiagnostics(diagnostics, {
            ok: false,
            error: { code: 'tool-catalog-failed', message: 'Could not read the MCP tool catalog.' },
          }))
        }
      },
    }, 'dsh-mcp-approval: tool catalog route')
    registerExactRoute(webCtx, webServer, {
      path: REFRESH_CATALOG_PATH,
      async handler(req, res) {
        if ((req.method ?? '').toUpperCase() !== 'POST') {
          writeJson(res, 405, withDiagnostics(diagnostics, {
            ok: false,
            error: { code: 'method-not-allowed', message: 'Use POST to refresh the tool catalog.' },
          }), { allow: 'POST' })
          return
        }
        try {
          await refreshMcpCatalog(ctx)
          await verifyConnectivity(true)
          const catalog = listMcpCatalog(ctx, unreachable)
          writeJson(res, 200, withDiagnostics(diagnostics, { ok: true, servers: catalog.servers, tools: catalog.tools }))
        } catch (error) {
          diagnostics.record('catalog-route', error)
          writeJson(res, 500, withDiagnostics(diagnostics, {
            ok: false,
            error: { code: 'catalog-refresh-failed', message: 'Could not refresh the MCP server and tool catalog.' },
          }))
        }
      },
    }, 'dsh-mcp-approval: catalog refresh route')
  })
}
