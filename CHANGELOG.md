# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.5.1] - 2026-12-22

First public release, published under the MIT License.

### Added

- One-shot approval gate for matching MCP tool calls (`tools/pre-execute`), with every MCP tool (`mcp__*`) gated by default.
- Server-agnostic configuration fields: `confirmPatterns`, `exemptPatterns`, and per-tool `toolOverrides`, all volatile so saved changes apply to the next matching call.
- Pattern matching that accepts both the real `mcp__<server>__<tool>` name and the displayed single-underscore alias `mcp_<server>_<tool>`.
- Visual configuration page listing managed MCP servers with live connection status and the tools of the selected server, with search, filters, per-tool switches, and pattern-rule editing.
- Host routes `GET /dsh-mcp-approval/tools` and `POST /dsh-mcp-approval/refresh` for the catalog and bounded reconnect recovery.
- Active connectivity verification for idle Streamable HTTP connections through DSH's bounded `mcpManager.probe`.
- Approval prompts with a bounded, non-secret target summary; persisted `reason` contains only the tool name.
- Automated test suite (`npm test`, Node.js 22+) and GitHub Actions CI.
- MIT `LICENSE`, repository metadata in `package.json`, and this changelog.

### Changed

- Approval summaries now use only generic target fields: `method`, `path`, `protocol`, `protocolName`, `jobId`, `fileName`, `code`, `name`, `id`, plus the item count of `items` and `ids`.

### Notes

- Versions before 2.5.1 (including the earlier `gateway-approval-gate` name and the 1.x → 2.0.0 configuration change) were internal and are not individually documented. See the README sections “Renamed from gateway-approval-gate” and “Upgrade from 1.1.0”.

[2.5.1]: https://github.com/Ellisata/dsh-mcp-approval/releases/tag/v2.5.1
