# dsh-mcp-approval

[![CI](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml/badge.svg)](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An MCP tool approval gate for DeepSeek Harness that adds a one-shot user approval prompt before matching MCP tool calls. Its configuration page lists managed MCP servers with live connection status, then shows the tools of the selected server. The policy stays server-agnostic and gateway-independent: **every MCP tool is gated by default**, whatever server provides it.

The package, plugin row, Client module, and Host route all use the `dsh-mcp-approval` name.

## Behavior

- A per-tool entry in `toolOverrides` decides first: `ask` requires approval, `allow` runs without a prompt.
- Without an override, a tool asks for approval before dispatch when its real public name or its displayed single-underscore alias matches `confirmPatterns`, unless either name matches `exemptPatterns`.
- Default `confirmPatterns` is `mcp__*`, so every MCP tool from every server is gated automatically. Native non-MCP tools pass through by default.
- No code or list update is needed when an MCP server adds, renames, or removes tools. New and renamed MCP tools are gated automatically.
- Patterns match the full tool name and accept both spellings: the real DSH name such as `mcp__github__search` and the displayed alias `mcp_github_search`. `*` matches any run of characters (including none) and `?` matches exactly one character. Matching is whole-name and case-sensitive.
- Description labels (`[read]`, `[probe]`, `[write]`) and any other description text do not affect the decision.
- Existing deny, cancel, and ask decisions from other policy listeners are preserved.
- A grant is `allowed-once`; every new gated call asks again.
- The prompt includes a bounded, non-secret target summary such as `fileName=...`, `path=...`, or `items[1]` when those fields are present. The persisted approval `reason` contains only the tool name.
- Requires the session approval policy to allow prompts. If the policy is `never`, gated calls are rejected without a prompt.
- Turning the plugin off or removing the bundle restores direct MCP tool calls.

## Configuration

With no configuration, every MCP call asks. Override the plugin row in the profile patch to narrow or refine the policy:

```yaml
- id: dsh-mcp-approval
  config:
    confirmPatterns:
      - "mcp__demo__*"
      - "mcp__github__delete_*"
    exemptPatterns:
      - "mcp__demo__demo_list"
      - "mcp__demo__demo_surface"
```

| Field | Default | Meaning |
|---|---|---|
| `confirmPatterns` | `['mcp__*']` | Tool-name glob patterns that require approval. Set it to `[]` to gate nothing. |
| `exemptPatterns` | `[]` | Trusted tool-name glob patterns that never ask. Evaluated after `confirmPatterns`, so an exemption wins. |
| `toolOverrides` | `[]` | Exact per-tool decisions: `{ name, mode: 'ask' or 'allow' }`. These take precedence over both pattern lists. The visual page edits this field. |

More examples:

- **Gate only one server:** `confirmPatterns: ["mcp__demo__*"]`. Other MCP servers and native tools pass.
- **Gate selected tools across servers:** `confirmPatterns: ["mcp__github__create_issue", "mcp__db__drop_*"]`.
- **Keep the default gate but skip trusted read-only tools:** `exemptPatterns: ["mcp__github__get_*", "mcp__demo__demo_list"]`.
- **Gate a native tool too:** add its exact name, for example `confirmPatterns: ["mcp__*", "pwsh"]`.

Keep exemption patterns narrow. For example, `mcp__github__*` exempts every current and future GitHub MCP tool. When a server is renamed, update only the patterns that explicitly contain that server name; the default `mcp__*` pattern needs no update.

## Visual configuration

Open **Plugins**, open the installed **dsh-mcp-approval** bundle, scroll to its component row, and select the row title to open the configuration page. The page reads the managed MCP server roster from DSH's `mcpManager` and the tools currently visible to the Host (globally or in a live agent session).

- The page uses DSH's own theme tokens for a layered card treatment: panels have a `border-l4` outline on a raised surface with a soft shadow, server cards sit on a lighter module tray with `border-l3` outlines, and row separators use the subtler `border-l2`. Selected servers add a brand-colored ring and tint, while edges, filters and advanced-rule fields use the stronger control outline. This keeps hierarchy legible in both light and dark themes.
- **MCP servers** appears first. Each server card shows its live status: **Online**, **Connecting**, **Waiting for credentials**, **Waiting for authorization**, **Disabled**, **Offline**, **Offline (error)**, **Offline (no response)**, or **Status unknown**. The header summarizes the total and online server counts; only **Online** counts as online. DSH's internal `reconnecting` and `closed` states are both presented as plain **Offline**, so an unreachable server never looks like it is permanently "reconnecting". Offline and disabled configured servers remain listed so their state is visible.
- Select a server card to scope the **MCP tools** panel to that server. The first online server is selected by default; an existing selection is kept across refreshes. Only an **Online** server exposes its tools for editing: residual tools reported for a server that is offline, disabled, connecting, or waiting for credentials/authorization stay hidden until it reconnects and the page is refreshed. The panel then explains the server state, or notes that an online server simply offers no tools.
- Tool rows use a simplified **single-underscore prefix**: `mcp__demo__demo_check_health` is shown as `mcp_demo_demo_check_health`. Only the two prefix connectors change; the server's raw tool name is kept as-is, including any underscores it already contains.
- Search by tool name or description, and filter by **Ask first**, **Run directly**, or **All**.
- Use the switch on each row to choose whether that tool asks before running. A changed switch is an exact `toolOverrides` entry and takes precedence over the wildcard rules. Settings for tools on other servers remain saved when you switch the selected server.
- A row with a **Custom** badge can return to its pattern rule with **Use rule**. **Clear all per-tool settings** removes all overrides without touching the patterns.
- **Advanced: pattern rules** exposes `confirmPatterns` and `exemptPatterns` as one-entry-per-line lists. Either spelling works there: for example `mcp_demo_*` and `mcp__demo__*` both target every `demo` tool, and the live preview uses the same dual matching as the Host policy.
- **Save** writes only the fields that changed, in one revision-fenced update; **Discard** drops staged edits.
- **Refresh** stays available in the **MCP servers** header, including when no servers are configured. Opening the page and selecting **Refresh** ask the Host to read the roster again and give managed offline servers a fresh connection attempt, whether DSH recorded them as `failed`, `closed`, or stuck in `reconnecting`. The catalog summary is a live status region, and focus returns to this header control after a retry. New tools have no override and follow the pattern rules, which ask by default.

The Host serves `{ ok: true, servers, tools }` from its authenticated `GET /dsh-mcp-approval/tools` route. Each server has `name`, `state`, `online`, `configured`, and `source`; each tool has `name`, `description`, and its `server`. The GET reads `mcpManager.list()` and never restarts a server. For connected managed Streamable HTTP servers it also runs DSH's own bounded `mcpManager.probe` at most once every ten seconds (see below); stdio servers and servers whose transport cannot be determined rely on the manager's status alone. If no manager is available but static `mcp-client` tools are visible, their namespaces still become discovered server entries (marked `source: "tools"`). All configuration writes still use DSH's own configuration form with its permission and revision checks. A profile without a Web host keeps the approval gate working but has no visual page.

The configuration page loads and refreshes through the authenticated `POST /dsh-mcp-approval/refresh` route. DSH's `mcp-client` keeps automatic retrying only while reconnection remains in its budget; after the status becomes `failed` (for example `gave-up`), it does not notice that the endpoint has returned. A `reconnecting` instance can also be waiting on a long backoff or a stale retry timer. The refresh route therefore calls `mcpManager.restart(name)` for managed entries currently in `failed`, `closed`, or `reconnecting`, then waits up to five seconds for their first connection attempt to settle before returning the same catalog shape. Connected, already connecting, disabled, and credential/authorization-waiting servers are not restarted. After that recovery step the route forces a fresh connectivity verification. A restart error for one server is isolated and the other servers are still refreshed.

While the configuration page is open and ready, it polls the `GET /dsh-mcp-approval/tools` route every two seconds and updates only when server or tool data changed. This keeps the page synchronized without a manual refresh: a server that recovers becomes **Online** and shows its tools automatically, while a retry that exhausts DSH's budget becomes **Offline (error)**. DSH's `reconnecting` state is presented as **Offline**, never as online or as a perpetual "Reconnecting" label. Selecting **Refresh** or reopening the page also gives a `reconnecting` server a fresh attempt immediately instead of leaving it on a long or stalled retry timer. Poll failures keep the last good snapshot; this is local polling, not a server-push stream.

### Stale Streamable HTTP connections

After the initial handshake, DSH's `mcp-client` has no periodic liveness check. When a Streamable HTTP MCP server is stopped while idle, the client receives no close event and `mcpManager.list()` can keep reporting `connected` even though the endpoint is gone. Trusting that cached state alone made the page show **Online** indefinitely.

To catch this without restarting a live server or spawning a duplicate stdio process, the Host checks only managed servers whose transport is `streamable-http` and whose manager state is currently `connected`. Every ten seconds at most, it calls `mcpManager.probe` with a three-second budget, one listing page, and one tool name; DSH's probe opens a separate temporary MCP session, reads one page of tool names, and closes it. A failed probe is shown as **Offline (no response)** with `online: false`; its tools stay hidden exactly like other offline states, while saved overrides are preserved. A later successful probe restores **Online** automatically. This verification does not restart the manager instance and an inconclusive probe error leaves the previous state untouched. Stdio servers are never probed because their child process exit already closes the transport; servers whose transport is unknown continue to use DSH's manager status.

All three policy fields are DSH volatile config fields. A saved visual change applies to the next matching tool call without reloading the plugin.

### Tool name display and pattern rules

The simplified prefix is the name users see in the configuration page. To avoid forcing ordinary users to translate what they see back into DSH's internal spelling, `confirmPatterns` and `exemptPatterns` accept both `mcp_<server>_<rawName>` and `mcp__<server>__<rawName>` and apply the same matching logic on the Host and in the page preview. For example, both `mcp_demo_*` and `mcp__demo__*` target all tools on server `demo`; an exemption such as `mcp_demo_demo_read_*` also overrides a canonical confirm pattern.

Existing configurations need no migration: default `confirmPatterns: ["mcp__*"]`, saved canonical patterns, and approval prompts keep their real names. Per-tool switches still store exact canonical names in `toolOverrides` (the page displays `mcp_demo_demo_check_health`, while the override is `{ "name": "mcp__demo__demo_check_health", "mode": "ask" }`). Search and rule matching accept either spelling. For server names that themselves contain `__`, the Host resolves the longest matching managed server name so aliases remain unambiguous.

### Why read-only tools are not detected automatically

The current DSH MCP bridge does not forward MCP read-only annotations or server identity metadata to `tools/pre-execute`, and a description's `[read]` label is authored text rather than an enforceable permission. This plugin therefore fails closed: all MCP tools ask by default, and you may explicitly exempt trusted names or patterns. A server's added tool can never become approval-free merely because its description claims it is read-only.

### Renamed from gateway-approval-gate

Earlier builds used the package and plugin row name `gateway-approval-gate`. The configuration fields are unchanged, but the Host route moved to `/dsh-mcp-approval/tools`. Remove the old bundle, install this directory as `dsh-mcp-approval`, and move any row configuration to the new `dsh-mcp-approval` row.

### Upgrade from 1.1.0

1.1.0 exposed `serverNames`, `readOnlyTools`, and `additionalReadOnlyTools` tied to one gateway's tool catalog. Those fields were removed in 2.0.0.

- The default now asks for every MCP tool, including read-only ones.
- Use `confirmPatterns` to limit confirmation to specific servers/tools.
- Use `exemptPatterns` for trusted tools that should not ask. The old built-in read-only list is intentionally not carried forward as a default because it tied the plugin to one gateway version.

## Limitations

- This is an approval gate, not a read-data privacy control. An exempted tool runs without asking regardless of what data it returns.
- Pattern matching is based on tool names only. A broad pattern such as `*` or `mcp__server__*` trusts all matching tools, including tools the server adds later.
- Native non-MCP tools are not gated unless you add them to `confirmPatterns`.
- The visual tool list only shows MCP tools currently known to the Host. Per-tool overrides for temporarily disconnected tools are preserved, but those tools are hidden while the server is not online and reappear automatically when the connection recovers. Status updates come from polling every two seconds while the page is open, so changes can lag by up to roughly one poll interval. Native-tool overrides must be edited in configuration.
- A `never` approval policy rejects gated calls. This plugin does not override that policy.
- This plugin does not change MCP servers and does not bypass their own safety checks.

## Install

Requires DSH `^0.3.0-rc.4` (declared in `engines.dsh` in `package.json`), and Node.js 22 or newer for development and tests.

Clone this repository and install the `dsh-mcp-approval` directory as a local DSH plugin bundle from **Plugins > Add plugin**, or with `plugin_manager` `install_bundle`. It affects every session in the profile.

```bash
git clone https://github.com/Ellisata/dsh-mcp-approval.git
cd dsh-mcp-approval
npm install
npm test
```

## Verify

Run the automated tests with Node.js 22 or newer:

```bash
npm install
npm test
```

The tests cover default gating of every MCP tool, server-agnostic matching, glob semantics, dual single-underscore/canonical pattern matching on both Host and page preview, per-server/per-tool configuration, override precedence, MCP server status and tool attribution, active connectivity verification for stale Streamable HTTP connections, the catalog route, bounded reconnect recovery for failed, closed, and reconnecting servers, client catalog normalization and change detection for live status updates, simplified display names, default-server selection, matching locale dictionaries, preservation of other policy decisions, private prompt summaries, and registration order.

Manual check:

1. Call any MCP tool through the assistant. A prompt should name the full MCP tool and include a safe target summary when available.
2. Rejecting must leave the tool unexecuted; allowing once must let only that single call proceed.
3. With approval policy `never`, a gated call must be rejected without a prompt.
4. In **Plugins > dsh-mcp-approval > component row**, confirm the **MCP servers** section appears above **MCP tools**, each configured server shows its connection state, and selecting a different server changes which tools are listed.
5. Change one tool of the selected server to **Run directly**, save, and confirm the switch survives reopening the page and selecting another server. With approval policy `ask`, that tool should run without a prompt while another MCP tool still asks.

## Security

- Approval prompts summarize only a bounded set of generic target fields: `method`, `path`, `protocol`, `protocolName`, `jobId`, `fileName`, `code`, `name`, `id`, and item counts for `items` and `ids`. All other arguments are omitted from the prompt, and the persisted `reason` contains only the tool name.
- The Host routes `GET /dsh-mcp-approval/tools` and `POST /dsh-mcp-approval/refresh` are registered on DSH's Web host and rely on the host's authentication and origin protections. The plugin implements no separate authentication layer, so keep the Web host authenticated and do not expose it to untrusted networks.
- The refresh route may call `mcpManager.restart` for managed servers in `failed`, `closed`, or `reconnecting` state. It never modifies server configuration and never restarts connected, disabled, or credential/authorization-waiting servers.
- The plugin does not store tool arguments or server credentials; the catalog exposes only server names, states, and tool names with short descriptions.
- Please report vulnerabilities privately through the repository's GitHub Security Advisories.

## Contributing

Issues and pull requests are welcome. Run `npm install` and `npm test` (Node.js 22+) before submitting a change. See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE) © Ellisata
