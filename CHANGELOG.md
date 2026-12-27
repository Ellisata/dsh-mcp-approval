# 更新日志

本文件记录 dsh-mcp-approval 的重要变更，遵循[语义化版本](https://semver.org/)。每个版本先列中文条目，再列英文条目。

All notable changes to dsh-mcp-approval are documented here, following
[Semantic Versioning](https://semver.org/). Chinese entries come first under
each release, followed by English entries.

## [0.2.0] - 2026-12-27

### 改进

- **更易读的审批提示**：提示把工具名拆成服务器与工具两部分，并标注操作类型（读取 / 写入 / 删除 / 调用，由工具名、`method` 或 `[read]`/`[write]`/`[delete]` 描述标签推断，仅作阅读提示）；目标摘要改用通用规则（最多 5 项、180 字符）：原始值 `key=value`，纯对象最多展开两层为 `parent.child=value`，数组显示 `key[数量]`；键名含敏感词（`password`、`token`、`secret`、`key`、`auth`、`session` 等）的参数在任意层级都不展示；未展示的顶层参数以数量提示（如「另有 2 个参数未展示」）而非静默省略。

### 兼容性

- **兼容 DSH `0.4.0-rc.1`**：`engines.dsh` 更新为 `^0.3.0-rc.4 || ^0.4.0-rc.1`，在继续支持 DSH `0.3.x` 的同时可在 DSH `0.4.0-rc.1` 上安装并激活（此前 `^0.3.0-rc.4` 会被 DSH 0.4 的版本兼容检查拒绝）。已对照 0.4.0-rc.1 核对并实测插件使用的宿主契约：`tools/pre-execute` 事件与 `{ prepend: true }` 监听选项、`{ kind: 'allow' | 'ask', reason, displayReason }` 决策、`mcpManager`（`list` / `probe` / `restart` / `whenSettled`、`registrations` 与 `config.servers`、状态字符串）、`tools.getAll(scope)`、`agents.list()`、`ctx.inject(['webServer'])` 与需鉴权的 `webServer.register({ kind: 'exact', path, handler })` 路由，以及客户端的 `__ModuleLoader__`、`slots` / `locale` / `configForms` 服务与 `plugins.row.config` / `settings.section` 槽位；新增 `test/compatibility.test.js` 校验 `engines.dsh` 范围，无需迁移数据。

### Changed

- **More readable approval prompts**: the prompt splits the tool name into server and tool and adds an action hint (read / write / delete / call, inferred from the tool name, `method`, or a `[read]`/`[write]`/`[delete]` description tag and shown as a readability aid only). Target summaries use a generic bounded rule (at most 5 items, 180 characters): primitives as `key=value`, plain objects flattened up to two levels as `parent.child=value`, arrays as `key[count]`. Arguments whose key name contains a sensitive word (`password`, `token`, `secret`, `key`, `auth`, `session`, …) are omitted at every level, and top-level arguments left out of the summary are reported as a count (e.g. `2 more arguments hidden`) instead of being dropped silently.

### Compatibility

- **Compatible with DSH `0.4.0-rc.1`**: `engines.dsh` is now `^0.3.0-rc.4 || ^0.4.0-rc.1`, so the plugin keeps supporting DSH `0.3.x` while installing and activating on DSH `0.4.0-rc.1` (the previous `^0.3.0-rc.4` is rejected by DSH 0.4's version compatibility check). The host contracts the plugin uses were checked and exercised on 0.4.0-rc.1: the `tools/pre-execute` event and `{ prepend: true }` listener options, `{ kind: 'allow' | 'ask', reason, displayReason }` decisions, `mcpManager` (`list` / `probe` / `restart` / `whenSettled`, `registrations` and `config.servers`, status strings), `tools.getAll(scope)`, `agents.list()`, `ctx.inject(['webServer'])` with authenticated `webServer.register({ kind: 'exact', path, handler })` routes, and the client `__ModuleLoader__`, `slots` / `locale` / `configForms` services and `plugins.row.config` / `settings.section` slots. Adds `test/compatibility.test.js` to guard the `engines.dsh` range; no data migration is needed.

## [0.1.0] - 2026-12-22

首个公开版本，以 MIT 协议开源。

### 新增

- **MCP 工具审批拦截**：默认拦截所有 MCP 工具（`mcp__*`），调用前请求一次性确认；其他策略的 deny/cancel/ask 决策保持不变，审批策略为 `never` 时直接拒绝。关闭插件即恢复直接调用。
- **策略配置**：`confirmPatterns`、`exemptPatterns`、`toolOverrides` 三个 volatile 字段，保存后下一次调用即生效；优先级为单项设置 > 豁免 > 确认。
- **双写法模式匹配**：`confirmPatterns`/`exemptPatterns` 支持 `*`/`?`，同时接受真实名称 `mcp__server__tool` 与界面别名 `mcp_server_tool`。
- **可视化配置页面**：显示受管 MCP 服务器的实时状态，按所选服务器列出工具，支持搜索、筛选、逐工具开关、高级模式规则编辑与保存/放弃，打开期间每两秒自动刷新。同一页面可从主设置的 **MCP 工具审批** 或 **Plugins > dsh-mcp-approval > 组件行** 进入，两处共用同一份配置与表单状态。
- **目录与刷新路由**：`GET /dsh-mcp-approval/tools` 返回服务器与工具目录；`POST /dsh-mcp-approval/refresh` 重读列表并让离线服务器重新连接；两者均依赖 DSH Web 主机鉴权。
- **陈旧连接校验**：对已连接的 Streamable HTTP 服务器定时调用 DSH 有界 `mcpManager.probe`，无响应时显示离线并隐藏其工具。
- **安全的审批提示**：提示仅摘要少量通用目标字段（如 `method`、`path`、`fileName`、`name`、`id`），持久化 `reason` 只含工具名。
- **排障诊断**：被降级吞掉的宿主错误按阶段记录最近消息与次数；设置 `DSH_MCP_APPROVAL_DEBUG=1` 时输出到 stderr，并在目录/刷新路由响应中附带 `diagnostics` 字段，同时内部探测集中到 `mcp-host-adapter.js`。
- **工程配套**：Host 按策略（`policy.js`）、目录（`catalog.js`）、路由（`routes.js`）与宿主适配（`mcp-host-adapter.js`）拆分，Client 源码位于 `src/client/` 并由 esbuild 构建为 `client.js`；55 个 `node --test` 用例（含 Host 与 Client 匹配逻辑一致性测试）、GitHub Actions CI、MIT `LICENSE`、中英文 README（默认中文）。

### 兼容性

- **依赖 DSH `^0.3.0-rc.4` 与 Node.js 22+**；首个公开发布版本，不涉及迁移。

### Added

- **MCP tool approval gate**: gates every MCP tool (`mcp__*`) by default with a one-shot approval prompt; deny/cancel/ask decisions from other policies are preserved, and calls are rejected without a prompt under a `never` policy. Turning the plugin off restores direct calls.
- **Policy configuration**: three volatile fields — `confirmPatterns`, `exemptPatterns`, `toolOverrides` — take effect on the next call; precedence is per-tool setting > exemption > confirm pattern.
- **Dual-spelling pattern matching**: `confirmPatterns`/`exemptPatterns` support `*`/`?` and accept both the real name `mcp__server__tool` and the displayed alias `mcp_server_tool`.
- **Visual configuration page**: shows live status of managed MCP servers, lists the selected server's tools, and supports search, filters, per-tool switches, advanced pattern-rule editing and save/discard, polling every two seconds while open. The same page is available from **MCP tool approvals** in main Settings and from **Plugins > dsh-mcp-approval > component row**; both entrances share one configuration and form state.
- **Catalog and refresh routes**: `GET /dsh-mcp-approval/tools` returns the server and tool catalog; `POST /dsh-mcp-approval/refresh` re-reads the roster and reconnects offline servers; both rely on DSH Web host authentication.
- **Stale connection check**: periodically calls DSH's bounded `mcpManager.probe` for connected Streamable HTTP servers and shows them offline with hidden tools when unreachable.
- **Safe approval prompts**: the prompt summarizes only a few generic target fields (e.g. `method`, `path`, `fileName`, `name`, `id`), and the persisted `reason` contains only the tool name.
- **Troubleshooting diagnostics**: swallowed host errors are recorded per stage (latest message and count); with `DSH_MCP_APPROVAL_DEBUG=1` they are logged to stderr and a `diagnostics` field is attached to catalog/refresh route responses; host internals access is isolated in `mcp-host-adapter.js`.
- **Project tooling**: Host split into policy (`policy.js`), catalog (`catalog.js`), routes (`routes.js`) and host adapter (`mcp-host-adapter.js`); Client sources live in `src/client/` and bundle to `client.js` via esbuild; 55 `node --test` cases (including Host↔Client matching parity tests), GitHub Actions CI, MIT `LICENSE`, and Chinese/English READMEs (Chinese by default).

### Compatibility

- **Requires DSH `^0.3.0-rc.4` and Node.js 22+**; this is the first public release, with no migration involved.

[0.2.0]: https://github.com/Ellisata/dsh-mcp-approval/releases/tag/v0.2.0
[0.1.0]: https://github.com/Ellisata/dsh-mcp-approval/releases/tag/v0.1.0
