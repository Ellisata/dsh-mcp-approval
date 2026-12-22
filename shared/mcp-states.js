/**
 * MCP server status strings shared by the Host adapter (mcp-host-adapter.js)
 * and the Client status table (src/client/constants.js).
 *
 * These mirror the states DSH's MCP manager reports. Purely data; no host APIs.
 */

export const MANAGED_SERVER_STATES = Object.freeze([
  'connected', 'connecting', 'reconnecting', 'waiting-credentials',
  'waiting-authorization', 'disabled', 'failed', 'closed',
])

export const RETRYABLE_MANAGED_SERVER_STATES = Object.freeze(['failed', 'closed', 'reconnecting'])

export const MCP_STATE_CONNECTED = 'connected'
