import { MANAGED_SERVER_STATES } from '../../shared/mcp-states.js'

export const NS = 'dshMcpApproval'
export const ENTRY_ID = 'dsh-mcp-approval'
export const SLOT_KEY = 'dsh-mcp-approval#dsh-mcp-approval'
export const TOOLS_URL = '/dsh-mcp-approval/tools'
export const CATALOG_REFRESH_URL = '/dsh-mcp-approval/refresh'
export const STATUS_POLL_MS = 2000
export const SERVERS_HEADING_ID = 'dsh-mcp-approval-servers-heading'
export const TOOLS_HEADING_ID = 'dsh-mcp-approval-tools-heading'

// Presentation per state; the state list itself comes from shared/mcp-states.js
// so manager states stay in sync with the Host adapter.
const STATE_APPEARANCE = {
  connected: { label: 'statusConnected', tone: 'success' },
  connecting: { label: 'statusConnecting', tone: 'warn' },
  reconnecting: { label: 'statusReconnecting', tone: 'error' },
  'waiting-credentials': { label: 'statusWaitingCredentials', tone: 'warn' },
  'waiting-authorization': { label: 'statusWaitingAuthorization', tone: 'warn' },
  disabled: { label: 'statusDisabled', tone: 'idle' },
  failed: { label: 'statusFailed', tone: 'error' },
  closed: { label: 'statusClosed', tone: 'error' },
  unreachable: { label: 'statusUnreachable', tone: 'error' },
  unknown: { label: 'statusUnknown', tone: 'idle' },
}

const STATE_EMPTY_HINT = {
  connected: 'noTools',
  connecting: 'hintConnecting',
  reconnecting: 'hintReconnecting',
  'waiting-credentials': 'hintWaitingCredentials',
  'waiting-authorization': 'hintWaitingAuthorization',
  disabled: 'hintDisabled',
  failed: 'hintFailed',
  closed: 'hintClosed',
  unreachable: 'hintUnreachable',
  unknown: 'hintUnknown',
}

// States the page renders that are derived by this plugin, not manager states.
const CLIENT_ONLY_SERVER_STATES = Object.freeze(['unreachable', 'unknown'])

const CLIENT_STATES = [...MANAGED_SERVER_STATES, ...CLIENT_ONLY_SERVER_STATES]

export const SERVER_STATE_META = Object.fromEntries(
  CLIENT_STATES.map(state => [state, STATE_APPEARANCE[state]]),
)

export const SERVER_EMPTY_HINT = Object.fromEntries(
  CLIENT_STATES.map(state => [state, STATE_EMPTY_HINT[state]]),
)

export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
