# dsh-mcp-approval

[![CI](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml/badge.svg)](https://github.com/Ellisata/dsh-mcp-approval/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/dsh-mcp-approval.svg)](https://www.npmjs.com/package/dsh-mcp-approval)
[![npm downloads](https://img.shields.io/npm/dm/dsh-mcp-approval.svg)](https://www.npmjs.com/package/dsh-mcp-approval)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

简体中文 | [English](README.en.md)

面向 DeepSeek Harness 的 MCP 工具审批插件：在匹配规则的 MCP 工具调用前弹出一次性确认。**默认拦截所有 MCP 工具（`mcp__*`）**，无需维护工具名单；策略不绑定任何服务器或网关。附带可视化配置页面，可查看受管服务器状态并逐工具设置。

![审批弹窗：调用 MCP 工具前的一次性确认，拒绝或允许一次](docs/screenshots/approval-prompt.zh.png)

## 功能

- 默认拦截所有 MCP 工具；批准仅对当次调用生效，每次调用都会重新询问。
- 三个 volatile 配置字段：`confirmPatterns`、`exemptPatterns`、`toolOverrides`，保存后下一次匹配调用即生效。
- 模式匹配支持 `*`/`?`，同时接受真实名称 `mcp__server__tool` 和界面显示别名 `mcp_server_tool`。
- 保留其他策略监听器的 deny/cancel/ask 决策；会话审批策略为 `never` 时受控调用直接拒绝。
- 配置页面显示受管 MCP 服务器的实时状态，支持搜索、筛选、逐工具开关与高级规则编辑；可从主设置或插件详情进入同一页面。
- 关闭插件或移除 bundle 即恢复 MCP 工具直接调用。

## 安装

需要 DSH `0.3.x` 或 `0.4.x`（`engines.dsh` 为 `^0.3.0-rc.4 || ^0.4.0-rc.1`，见 `package.json`）。

**方式一：通过 GitHub 地址在线安装（推荐）**

在 DSH 中打开 **Plugins > Add plugin**，输入 GitHub 仓库地址 `https://github.com/Ellisata/dsh-mcp-approval`（或 `Ellisata/dsh-mcp-approval`、`github:Ellisata/dsh-mcp-approval`），插件管理器会自动从 GitHub 拉取并安装。

**方式二：下载 Release 包（无需 Node.js，可离线安装）**

1. 从 [Releases](https://github.com/Ellisata/dsh-mcp-approval/releases/latest) 下载 `dsh-mcp-approval-<版本>.zip`（已内置运行依赖，可离线安装）。
2. 解压到任意目录，得到 `dsh-mcp-approval-<版本>/` 文件夹。
3. 在 DSH 中打开 **Plugins > Add plugin**，选择该文件夹（或通过 `plugin_manager` 的 `install_bundle` 安装为本地插件 bundle）。插件对该 profile 下所有会话生效。

**方式三：从 npm 安装**

在 DSH 中打开 **Plugins > Add plugin**，输入 npm 包名 `dsh-mcp-approval`（可带版本，如 `dsh-mcp-approval@0.1.0`）即可在线安装；国内网络可在安装界面把 Registry 切换为 npmmirror 镜像。npm 包地址：<https://www.npmjs.com/package/dsh-mcp-approval>。

## 版本兼容

插件通过 `package.json` 的 `engines.dsh` 声明所支持的 DSH 版本范围：

| 插件版本 | 要求的 DSH 版本 | Node.js | 说明 |
|---|---|---|---|
| `0.2.0` | `0.3.x` / `0.4.x` | `>=22` | 兼容 DSH `0.4.0-rc.1`；更易读的审批提示 |
| `0.1.0` | `^0.3.0-rc.4` | `>=22` | 首个公开版本 |

`0.3.x` 对应 `^0.3.0-rc.4`（`>=0.3.0-rc.4 <0.4.0`，含 `0.3.0-rc.x` 预发布版），`0.4.x` 对应 `^0.4.0-rc.1`（`>=0.4.0-rc.1 <0.5.0`，含 `0.4.0-rc.1` 预发布版）。自 `0.2.0` 起 `engines.dsh` 为 `^0.3.0-rc.4 || ^0.4.0-rc.1`：同时支持 DSH `0.3.x` 与 `0.4.x`。

## 配置

默认无需配置：所有 MCP 工具都会询问。可在 profile patch 中覆盖插件行：

```yaml
- id: dsh-mcp-approval
  config:
    confirmPatterns:
      - "mcp__demo__*"
      - "mcp__github__delete_*"
    exemptPatterns:
      - "mcp__demo__demo_list"
```

| 字段 | 默认值 | 说明 |
|---|---|---|
| `confirmPatterns` | `['mcp__*']` | 需要确认的工具名通配模式；设为 `[]` 表示不拦截。 |
| `exemptPatterns` | `[]` | 免确认的受信任模式，优先于确认模式。 |
| `toolOverrides` | `[]` | 精确单项设置 `{ name, mode: 'ask' \| 'allow' }`，优先级最高；由可视化页面维护。 |

示例：

- 只拦截某台服务器：`confirmPatterns: ["mcp__demo__*"]`
- 跳过受信任的只读工具：`exemptPatterns: ["mcp__github__get_*"]`
- 连原生工具一起拦截：`confirmPatterns: ["mcp__*", "pwsh"]`

豁免模式要尽量窄：`mcp__server__*` 这样的宽模式会信任该服务器当前及未来新增的所有工具。

## 可视化配置

![MCP 工具审批设置页：服务器在线状态与逐工具开关](docs/screenshots/settings-page.zh.png)

同一配置页面有两个入口，共用同一份配置和表单状态：

- **主设置**：左下角账号菜单 → **设置** → **MCP 工具审批**
- **插件管理**：**Plugins > dsh-mcp-approval > 组件行**

- **MCP 服务器** 区显示每台受管服务器的实时状态：在线、连接中、等待凭据、等待授权、已停用、离线、离线（异常）、离线（无响应）或状态未知。
- 选中 **在线** 服务器后，**MCP 工具** 区列出其工具；可搜索、按 **需确认** / **直接放行** / **全部** 筛选，并用开关逐个设置。
- **高级：通配模式规则** 可编辑 `confirmPatterns` 与 `exemptPatterns`；**保存** 只写入改动字段，**放弃更改** 丢弃暂存修改。
- 打开页面与加载失败后的 **重试** 只通过 `GET /dsh-mcp-approval/tools` 读取目录，不会改变服务器状态。**刷新** 会调用 `POST /dsh-mcp-approval/refresh` 重新读取服务器列表，并让离线服务器重新尝试连接；页面打开期间每两秒轮询一次，变化时自动更新。

Host 通过需要鉴权的 `GET /dsh-mcp-approval/tools` 与 `POST /dsh-mcp-approval/refresh` 路由向页面提供数据；没有 Web 主机的 profile 仍可使用审批拦截，只是没有可视化页面。

## 安全说明

- 确认提示把工具名拆为服务器与工具两部分，并给出操作类型提示（读取 / 写入 / 删除 / 调用）：由工具名、`method` 参数或描述开头的 `[read]`/`[write]`/`[delete]` 标签推断，仅用于帮助阅读，不代表对工具实际行为的保证。目标摘要最多 5 项、总长 180 字符：原始值显示为 `key=value`，纯对象最多展开两层为 `parent.child=value`，数组只显示 `key[数量]`；键名任意层级含 `password`、`token`、`secret`、`key`、`auth`、`session` 等敏感词的参数跳过不展示，未展示的顶层参数只显示数量；持久化的 `reason` 只有工具名。
- 路由依赖 DSH Web 主机的鉴权与来源保护，插件不实现独立鉴权层，请勿将 Web 主机暴露给不受信任的网络。
- 刷新路由可能重启处于 `failed`/`closed`/`reconnecting` 的受管服务器，不会修改服务器配置，也不会重启已连接、已停用或等待凭据/授权的服务器。
- 本插件是审批拦截而非数据隐私控制：被豁免或允许的工具无论返回什么都会直接执行。

更多策略语义、连通性校验与历史变更见 [CHANGELOG.md](CHANGELOG.md)。

## 排查问题

设置环境变量 `DSH_MCP_APPROVAL_DEBUG=1` 后，插件会把降级吞掉的宿主错误以 `[dsh-mcp-approval]` 前缀输出到 stderr，并在 `/dsh-mcp-approval/tools` 与 `/dsh-mcp-approval/refresh` 的响应中附带 `diagnostics` 字段（各阶段最近错误与计数）。默认关闭，不影响正常运行。

## 开发与贡献

需要 Node.js 22+。欢迎提交 issue 和 pull request，提交前请运行：

```bash
git clone https://github.com/Ellisata/dsh-mcp-approval.git
cd dsh-mcp-approval
npm install
npm test
```

`client.js` 由 `src/client/` 经 esbuild 构建（`npm run build`，`npm test` 也会先构建）。发现安全漏洞请通过 [SECURITY.md](SECURITY.md) 说明的方式私密报告。

## 许可证

[MIT](LICENSE) © Ellisata
