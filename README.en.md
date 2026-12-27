# dsh-mcp-approval

[![CI](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml/badge.svg)](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/dsh-mcp-approval.svg)](https://www.npmjs.com/package/dsh-mcp-approval)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-approval.svg)](https://www.npmjs.com/package/dsh-mcp-approval)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

English | [简体中文](README.md)

An MCP tool approval gate for DeepSeek Harness: shows a one-shot approval prompt before matching MCP tool calls. **Every MCP tool (`mcp__*`) is gated by default** with no tool list to maintain, and the policy is not bound to any server or gateway. Includes a visual configuration page showing managed server status and per-tool settings.

![Approval prompt: one-shot confirmation before an MCP tool call — Reject or Allow once](docs/screenshots/approval-prompt.en.png)

## Features

- Gates every MCP tool by default; an approval applies to that single call only, so each new call asks again.
- Three volatile config fields: `confirmPatterns`, `exemptPatterns`, `toolOverrides`; a saved change applies to the next matching call without reloading the plugin.
- Pattern matching supports `*`/`?` and accepts both the real name `mcp__server__tool` and the displayed alias `mcp_server_tool`.
- Preserves deny/cancel/ask decisions from other policy listeners; when the session approval policy is `never`, gated calls are rejected without a prompt.
- The configuration page shows live status of managed MCP servers and supports search, filters, per-tool switches, and advanced pattern-rule editing; the same page is reachable from main Settings and the plugin detail.
- Turning the plugin off or removing the bundle restores direct MCP tool calls.

## Install

Requires DSH `0.3.x` or `0.4.x` (`engines.dsh` is `^0.3.0-rc.4 || ^0.4.0-rc.1`, see `package.json`).

**Option 1: Install online from the GitHub address (recommended)**

In DSH open **Plugins > Add plugin** and enter the GitHub repository address `https://github.com/Ellisata/dsh-mcp-approval` (or `Ellisata/dsh-mcp-approval`, `github:Ellisata/dsh-mcp-approval`); the plugin manager pulls and installs it from GitHub automatically.

**Option 2: Download the release zip (no Node.js needed, installs offline)**

1. Download `dsh-mcp-approval-<version>.zip` from [Releases](https://github.com/Ellisata/dsh-mcp-approval/releases/latest) (runtime dependencies are bundled, so it installs offline).
2. Unzip it anywhere; you get a `dsh-mcp-approval-<version>/` folder.
3. In DSH open **Plugins > Add plugin** and select that folder (or use `plugin_manager` `install_bundle` to install it as a local plugin bundle). It affects every session in the profile.

**Option 3: Install from npm**

In DSH open **Plugins > Add plugin** and enter the npm package name `dsh-mcp-approval` (optionally with a version, e.g. `dsh-mcp-approval@0.1.0`) to install it online; for networks in mainland China you can switch the Registry to the npmmirror mirror in the install dialog. npm package: <https://www.npmjs.com/package/dsh-mcp-approval>.

## Version compatibility

The plugin declares its supported DSH version range via `engines.dsh` in `package.json`:

| Plugin version | Required DSH version | Node.js | Notes |
|---|---|---|---|
| Unreleased | `0.3.x` / `0.4.x` | `>=22` | Compatible with DSH `0.4.0-rc.1`; more readable approval prompts |
| `0.1.0` | `^0.3.0-rc.4` | `>=22` | First public release |

`0.3.x` corresponds to `^0.3.0-rc.4` (`>=0.3.0-rc.4 <0.4.0`, including `0.3.0-rc.x` prereleases) and `0.4.x` to `^0.4.0-rc.1` (`>=0.4.0-rc.1 <0.5.0`, including the `0.4.0-rc.1` prerelease). From the unreleased version on, `engines.dsh` is `^0.3.0-rc.4 || ^0.4.0-rc.1`: it supports DSH `0.3.x` and `0.4.x`.

## Configuration

No configuration is needed by default: every MCP call asks. Override the plugin row in the profile patch to refine the policy:

```yaml
- id: dsh-mcp-approval
  config:
    confirmPatterns:
      - "mcp__demo__*"
      - "mcp__github__delete_*"
    exemptPatterns:
      - "mcp__demo__demo_list"
```

| Field | Default | Meaning |
|---|---|---|
| `confirmPatterns` | `['mcp__*']` | Tool-name patterns that require approval; set to `[]` to gate nothing. |
| `exemptPatterns` | `[]` | Trusted tool-name patterns that never ask; evaluated after and win over confirm patterns. |
| `toolOverrides` | `[]` | Exact per-tool decisions `{ name, mode: 'ask' \| 'allow' }`; highest precedence, edited by the visual page. |

Examples:

- Gate only one server: `confirmPatterns: ["mcp__demo__*"]`
- Skip trusted read-only tools: `exemptPatterns: ["mcp__github__get_*"]`
- Gate a native tool too: `confirmPatterns: ["mcp__*", "pwsh"]`

Keep exemption patterns narrow: a broad pattern like `mcp__server__*` trusts every current and future tool on that server.

## Visual configuration

![MCP tool approvals settings page: live server status and per-tool switches](docs/screenshots/settings-page.en.png)

The same configuration page has two entrances that share one configuration and form state:

- **Main Settings**: account menu (bottom left) → **Settings** → **MCP tool approvals**
- **Plugin Manager**: **Plugins > dsh-mcp-approval > component row**

- **MCP servers** shows the live state of each managed server: Online, Connecting, Waiting for credentials, Waiting for authorization, Disabled, Offline, Offline (error), Offline (no response), or Status unknown.
- Selecting an **Online** server lists its tools in **MCP tools**; search, filter by **Ask first** / **Run directly** / **All**, and toggle each tool with its switch.
- **Advanced: pattern rules** edits `confirmPatterns` and `exemptPatterns`; **Save** writes only changed fields, and **Discard** drops staged edits.
- Opening the page and **Retry** after a load error only read the catalog through `GET /dsh-mcp-approval/tools`, leaving server state untouched. **Refresh** calls `POST /dsh-mcp-approval/refresh` to re-read the server roster and give offline servers a fresh connection attempt; while open, the page polls every two seconds and updates when data changes.

The Host serves the page through the authenticated `GET /dsh-mcp-approval/tools` and `POST /dsh-mcp-approval/refresh` routes. A profile without a Web host keeps the approval gate but has no visual page.

## Security

- Approval prompts split the tool name into server and tool and show an action hint (read / write / delete / call) inferred from the tool name, the `method` argument, or a leading `[read]`/`[write]`/`[delete]` description tag; the label is a readability aid, not a guarantee of the tool's behavior. The target summary shows at most 5 items and 180 characters: primitives as `key=value`, plain objects flattened up to two levels as `parent.child=value`, arrays as `key[count]`. Keys whose name contains a sensitive word (`password`, `token`, `secret`, `key`, `auth`, `session`, …) are skipped at every level, and top-level arguments with nothing displayed are reported as a count only; the persisted `reason` contains only the tool name.
- The routes rely on the DSH Web host's authentication and origin protections. The plugin implements no separate authentication layer, so do not expose the Web host to untrusted networks.
- The refresh route may restart managed servers in `failed`/`closed`/`reconnecting` state; it never modifies server configuration or restarts connected, disabled, or credential/authorization-waiting servers.
- This is an approval gate, not a read-data privacy control: exempted or allowed tools run without asking regardless of what data they return.

See [CHANGELOG.md](CHANGELOG.md) for detailed policy semantics, connectivity checks, and history.

## Troubleshooting

Set `DSH_MCP_APPROVAL_DEBUG=1` to log swallowed host errors to stderr with a `[dsh-mcp-approval]` prefix and to include a `diagnostics` field (latest error and count per stage) in `/dsh-mcp-approval/tools` and `/dsh-mcp-approval/refresh` responses. Off by default and has no effect on normal operation.

## Development and contributing

Requires Node.js 22+. Issues and pull requests are welcome; before submitting a change, run:

```bash
git clone https://github.com/Ellisata/dsh-mcp-approval.git
cd dsh-mcp-approval
npm install
npm test
```

`client.js` is built from `src/client/` with esbuild (`npm run build`; `npm test` rebuilds first). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © Ellisata
