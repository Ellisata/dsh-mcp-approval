window.__ModuleLoader__.load({
  id: 'dsh-mcp-approval',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const NS = 'dshMcpApproval';
    const ENTRY_ID = 'dsh-mcp-approval';
    const SLOT_KEY = 'dsh-mcp-approval#dsh-mcp-approval';
    const TOOLS_URL = '/dsh-mcp-approval/tools';
    const CATALOG_REFRESH_URL = '/dsh-mcp-approval/refresh';
    const STATUS_POLL_MS = 2000;
    const SERVERS_HEADING_ID = 'dsh-mcp-approval-servers-heading';
    const TOOLS_HEADING_ID = 'dsh-mcp-approval-tools-heading';

    const zh = {
      summary: '先查看 MCP 服务器的在线状态，再按所选服务器配置各个 MCP 工具的调用前确认方式。',
      intro: '先确认 MCP 服务器的在线情况，再选择一台服务器查看并配置它的工具。默认情况下，所有 MCP 工具都需要确认；单项设置优先于高级模式规则，并在保存后生效。',
      loading: '正在加载…',
      serversHeading: 'MCP 服务器',
      serversLoading: '正在读取 MCP 服务器状态…',
      serversSummary: '共 {servers} 个 MCP 服务器 · {online} 个在线',
      selectedTag: '已选',
      sourceTools: '从工具发现',
      statusConnected: '在线',
      statusConnecting: '连接中',
      statusReconnecting: '离线',
      statusWaitingCredentials: '等待凭据',
      statusWaitingAuthorization: '等待授权',
      statusDisabled: '已停用',
      statusFailed: '离线（异常）',
      statusClosed: '离线',
      statusUnreachable: '离线（无响应）',
      statusUnknown: '状态未知',
      serverToolsCount: '{count} 个工具',
      selectServerLabel: '选择 MCP 服务器 {name}',
      toolsHeading: 'MCP 工具',
      toolsForServer: '{server} · {count} 个工具',
      searchPlaceholder: '搜索工具名称或说明',
      searchLabel: '搜索 MCP 工具',
      clear: '清除',
      refresh: '刷新',
      loadingTools: '正在读取当前 MCP 工具…',
      loadError: '无法读取 MCP 服务器和工具列表。请确认插件宿主部分正在运行，然后重试。',
      retry: '重试',
      emptyServers: '当前没有已配置的 MCP 服务器。请先配置并启用 MCP 服务器，然后刷新。',
      noTools: '这个 MCP 服务器当前没有提供工具。',
      hintConnecting: '该 MCP 服务器正在连接，连接完成后会自动显示工具。',
      hintReconnecting: '该 MCP 服务器当前离线；恢复后点击“刷新”可重新连接。',
      hintWaitingCredentials: '该 MCP 服务器正在等待凭据，配置完成后会自动显示工具。',
      hintWaitingAuthorization: '该 MCP 服务器正在等待授权，完成授权后会自动显示工具。',
      hintDisabled: '该 MCP 服务器已停用，启用并连接后可查看工具。',
      hintFailed: '该 MCP 服务器当前离线（连接异常），恢复后点击“刷新”可重新连接。',
      hintClosed: '该 MCP 服务器当前离线，点击“刷新”可重新连接。',
      hintUnreachable: '该 MCP 端点没有响应健康检查，工具已暂时隐藏；端点恢复响应后会自动显示工具。',
      hintUnknown: '无法确定该 MCP 服务器的在线状态，当前没有可显示的工具。',
      noMatches: '所选服务器中没有匹配当前搜索和筛选的工具。',
      filterAll: '全部',
      filterAsk: '需确认',
      filterAllow: '直接放行',
      ask: '需确认',
      allow: '直接放行',
      custom: '单项设置',
      resetTool: '恢复默认规则',
      resetToolLabel: '清除 {name} 的单项设置',
      resetAll: '清除全部单项设置（{count}）',
      countAll: '该服务器共 {tools} 个工具：{ask} 个需确认，{allow} 个直接放行。',
      countFiltered: '显示 {visible} / {tools} 个工具；该服务器全部工具中 {ask} 个需确认，{allow} 个直接放行。',
      toggleLabel: '更改 {name} 的调用前确认设置',
      switchTitle: '打开：调用前确认；关闭：直接放行',
      unsaved: '有未保存的更改',
      saved: '已保存',
      saveFailed: '保存失败，配置未更改。请重试。',
      save: '保存',
      saving: '正在保存…',
      discard: '放弃更改',
      readOnly: '当前配置不可写。',
      unavailable: '当前无法读取插件配置。',
      advanced: '高级：通配模式规则',
      patternCount: '确认 {confirm} 条 · 豁免 {exempt} 条',
      confirmPatternsLabel: '需要确认的工具模式（每行一个）',
      confirmPatternsHint: '支持 * 和 ?。界面显示的单下划线名称与真实双下划线名称均可匹配，例如 mcp_demo_* 或 mcp__demo__*。单项设置优先。',
      exemptPatternsLabel: '免确认的工具模式（每行一个）',
      exemptPatternsHint: '可使用界面显示的单下划线名称或真实双下划线名称；豁免优先于确认模式，仅对信任的工具使用。',
    };

    const en = {
      summary: 'See which MCP servers are online, then configure how tools from the selected server ask before running.',
      intro: 'Review MCP server status first, then select one server to review and configure its tools. By default every MCP tool asks before running. Per-tool settings take precedence over the advanced pattern rules and apply after you save.',
      loading: 'Loading…',
      serversHeading: 'MCP servers',
      serversLoading: 'Loading MCP server status…',
      serversSummary: '{servers} MCP servers · {online} online',
      selectedTag: 'Selected',
      sourceTools: 'Discovered from tools',
      statusConnected: 'Online',
      statusConnecting: 'Connecting',
      statusReconnecting: 'Offline',
      statusWaitingCredentials: 'Waiting for credentials',
      statusWaitingAuthorization: 'Waiting for authorization',
      statusDisabled: 'Disabled',
      statusFailed: 'Offline (error)',
      statusClosed: 'Offline',
      statusUnreachable: 'Offline (no response)',
      statusUnknown: 'Status unknown',
      serverToolsCount: '{count} tools',
      selectServerLabel: 'Select MCP server {name}',
      toolsHeading: 'MCP tools',
      toolsForServer: '{server} · {count} tools',
      searchPlaceholder: 'Search tool names or descriptions',
      searchLabel: 'Search MCP tools',
      clear: 'Clear',
      refresh: 'Refresh',
      loadingTools: 'Loading current MCP tools…',
      loadError: 'Could not load MCP servers and tools. Make sure the plugin Host side is running, then retry.',
      retry: 'Retry',
      emptyServers: 'No MCP servers are configured. Configure and enable an MCP server, then refresh.',
      noTools: 'This MCP server currently offers no tools.',
      hintConnecting: 'This MCP server is connecting. Its tools will appear automatically once it connects.',
      hintReconnecting: 'This MCP server is offline. Select Refresh to reconnect after it recovers.',
      hintWaitingCredentials: 'This MCP server is waiting for credentials. Its tools will appear automatically after they are configured.',
      hintWaitingAuthorization: 'This MCP server is waiting for authorization. Its tools will appear automatically after it is authorized.',
      hintDisabled: 'This MCP server is disabled. Enable and connect it to view its tools.',
      hintFailed: 'This MCP server is offline after a connection error. Select Refresh after it recovers to reconnect.',
      hintClosed: 'This MCP server is offline. Select Refresh to reconnect.',
      hintUnreachable: 'The MCP endpoint did not respond to the health check, so its tools are temporarily hidden. They will reappear when the endpoint responds again.',
      hintUnknown: 'The online status of this MCP server could not be determined, and it currently has no tools to show.',
      noMatches: 'No tools from the selected server match the current search and filter.',
      filterAll: 'All',
      filterAsk: 'Ask first',
      filterAllow: 'Run directly',
      ask: 'Ask first',
      allow: 'Run directly',
      custom: 'Custom',
      resetTool: 'Use rule',
      resetToolLabel: 'Clear the per-tool setting for {name}',
      resetAll: 'Clear all per-tool settings ({count})',
      countAll: 'This server has {tools} tools: {ask} ask first, {allow} run directly.',
      countFiltered: 'Showing {visible} of {tools} tools; across this server, {ask} ask first and {allow} run directly in total.',
      toggleLabel: 'Change whether {name} asks before running',
      switchTitle: 'On: ask before running; off: run directly',
      unsaved: 'Unsaved changes',
      saved: 'Saved',
      saveFailed: 'Save failed; the configuration was not changed. Try again.',
      save: 'Save',
      saving: 'Saving…',
      discard: 'Discard',
      readOnly: 'This configuration is read-only.',
      unavailable: 'This plugin configuration is unavailable.',
      advanced: 'Advanced: pattern rules',
      patternCount: '{confirm} confirm · {exempt} exempt',
      confirmPatternsLabel: 'Tool patterns that require approval (one per line)',
      confirmPatternsHint: 'Supports * and ?. Both the single-underscore names shown here and real double-underscore names match, for example mcp_demo_* or mcp__demo__*. Per-tool settings take precedence.',
      exemptPatternsLabel: 'Tool patterns exempt from approval (one per line)',
      exemptPatternsHint: 'Accepts both the displayed single-underscore names and real double-underscore names. Exemptions win over confirm patterns; use only for trusted tools.',
    };

    const SERVER_STATE_META = {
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
    };

    const SERVER_EMPTY_HINT = {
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
    };

    function normalizeServerState(state) {
      return typeof state === 'string' && Object.prototype.hasOwnProperty.call(SERVER_STATE_META, state)
        ? state
        : 'unknown';
    }

    function toolDisplayName(name, server) {
      if (typeof name !== 'string') return '';
      const prefix = typeof server === 'string' && server !== '' ? `mcp__${server}__` : null;
      if (prefix !== null && name.startsWith(prefix)) {
        return `mcp_${server}_${name.slice(prefix.length)}`;
      }
      return name.startsWith('mcp__') ? `mcp_${name.slice('mcp__'.length)}` : name;
    }

    function serverMeta(state) {
      return SERVER_STATE_META[normalizeServerState(state)];
    }

    function serverEmptyHint(state) {
      return SERVER_EMPTY_HINT[normalizeServerState(state)];
    }

    // Keep this match in sync with the Host policy in index.js.
    function globMatch(pattern, value) {
      let p = 0;
      let v = 0;
      let star = -1;
      let starValue = 0;
      while (v < value.length) {
        if (p < pattern.length && (pattern[p] === '?' || pattern[p] === value[v])) {
          p++;
          v++;
        } else if (p < pattern.length && pattern[p] === '*') {
          star = p++;
          starValue = v;
        } else if (star !== -1) {
          p = star + 1;
          v = ++starValue;
        } else {
          return false;
        }
      }
      while (p < pattern.length && pattern[p] === '*') p++;
      return p === pattern.length;
    }

    function patternMode(name, confirmPatterns, exemptPatterns, alias = name) {
      const names = alias !== name ? [name, alias] : [name];
      const matches = patterns => patterns.some(pattern => names.some(candidate => globMatch(pattern, candidate)));
      const covered = matches(confirmPatterns);
      if (!covered) return 'allow';
      return matches(exemptPatterns) ? 'allow' : 'ask';
    }

    function normalizeStrings(value) {
      if (!Array.isArray(value)) return [];
      return value.filter(item => typeof item === 'string' && item.length > 0);
    }

    function normalizeOverrides(value) {
      if (!Array.isArray(value)) return [];
      const map = new Map();
      for (const entry of value) {
        if (entry && typeof entry.name === 'string' && entry.name !== ''
          && (entry.mode === 'ask' || entry.mode === 'allow')) {
          map.set(entry.name, entry.mode);
        }
      }
      return [...map.entries()]
        .map(([name, mode]) => ({ name, mode }))
        .sort((left, right) => left.name.localeCompare(right.name));
    }

    function inferServerName(name, knownServerNames) {
      if (typeof name !== 'string' || !name.startsWith('mcp__')) return null;
      let matched = null;
      for (const server of knownServerNames) {
        if (typeof server !== 'string' || server === '') continue;
        if (name.startsWith(`mcp__${server}__`) && (matched === null || server.length > matched.length)) {
          matched = server;
        }
      }
      if (matched !== null) return matched;
      const rest = name.slice('mcp__'.length);
      const separator = rest.indexOf('__');
      if (separator > 0) return rest.slice(0, separator);
      return rest === '' ? null : rest;
    }

    function normalizeTools(value, knownServerNames = []) {
      if (!Array.isArray(value)) return [];
      const found = new Map();
      for (const entry of value) {
        if (entry && typeof entry.name === 'string' && entry.name.startsWith('mcp__')) {
          const explicit = typeof entry.server === 'string' && entry.server !== '' ? entry.server : null;
          found.set(entry.name, {
            name: entry.name,
            description: typeof entry.description === 'string' ? entry.description : '',
            server: explicit || inferServerName(entry.name, knownServerNames),
          });
        }
      }
      return [...found.values()].sort((left, right) => left.name.localeCompare(right.name));
    }

    function normalizeServers(value) {
      if (!Array.isArray(value)) return [];
      const found = new Map();
      for (const entry of value) {
        if (entry && typeof entry.name === 'string' && entry.name !== '' && !found.has(entry.name)) {
          found.set(entry.name, {
            name: entry.name,
            state: normalizeServerState(entry.state),
            source: entry.source === 'managed' ? 'managed' : 'tools',
          });
        }
      }
      return [...found.values()];
    }

    function normalizeCatalog(body) {
      const servers = normalizeServers(body && body.servers);
      const known = new Set(servers.map(server => server.name));
      const tools = normalizeTools(body && body.tools, servers.map(server => server.name));
      for (const tool of tools) {
        const server = tool.server || inferServerName(tool.name, known) || 'unknown';
        tool.server = server;
        tool.displayName = toolDisplayName(tool.name, server);
        if (!known.has(server)) {
          known.add(server);
          servers.push({ name: server, state: 'connected', source: 'tools' });
        }
      }
      return { servers, tools };
    }

    function catalogSignature(catalog) {
      return JSON.stringify({
        servers: catalog.servers.map(server => [server.name, server.state, server.source]),
        tools: catalog.tools.map(tool => [tool.name, tool.server, tool.description]),
      });
    }

    function chooseDefaultServer(servers, current) {
      if (typeof current === 'string' && servers.some(server => server.name === current)) return current;
      const online = servers.find(server => server.state === 'connected');
      return online ? online.name : (servers.length > 0 ? servers[0].name : null);
    }

    function toolsForConnectedServer(tools, server) {
      if (!server || server.state !== 'connected') return [];
      return tools.filter(tool => tool.server === server.name);
    }

    function parsePatterns(text) {
      const result = [];
      const seen = new Set();
      for (const line of String(text).split(/\r?\n/)) {
        const pattern = line.trim();
        if (pattern !== '' && !seen.has(pattern)) {
          seen.add(pattern);
          result.push(pattern);
        }
      }
      return result;
    }

    function sameStrings(left, right) {
      return left.length === right.length && left.every((value, index) => value === right[index]);
    }

    function overrideSignature(overrides) {
      return JSON.stringify(overrides.map(entry => [entry.name, entry.mode]));
    }

    function makeDraft(saved) {
      return {
        confirmText: saved.confirmPatterns.join('\n'),
        exemptText: saved.exemptPatterns.join('\n'),
        toolOverrides: saved.toolOverrides.map(entry => ({ ...entry })),
      };
    }

    function toneColor(tone) {
      if (tone === 'success') return 'var(--dsw-alias-state-success-primary)';
      if (tone === 'warn') return 'var(--dsw-alias-state-warn-primary)';
      if (tone === 'error') return 'var(--dsw-alias-state-error-primary)';
      return 'var(--dsw-alias-label-secondary)';
    }

    function toneDot(tone) {
      if (tone === 'success') return 'var(--dsw-alias-state-success-primary)';
      if (tone === 'warn') return 'var(--dsw-alias-state-warn-primary)';
      if (tone === 'error') return 'var(--dsw-alias-state-error-primary)';
      return 'var(--dsw-alias-state-idle-primary)';
    }

    const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

    function createStyles() {
      const divider = '1px solid var(--dsw-alias-border-l2)';
      const controlBorder = '1px solid var(--dsw-alias-border-l3)';
      const panelBorder = '1px solid var(--dsw-alias-border-l4)';
      const moduleSurface = 'var(--dsw-alias-bg-module-platform)';
      const brandTint = 'color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1))';
      return {
        root: {
          display: 'flex', flexDirection: 'column', gap: '18px', minWidth: 0,
          color: 'var(--dsw-alias-label-primary)', fontSize: '13px', lineHeight: 1.5,
        },
        intro: {
          margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: '13px', lineHeight: 1.55,
        },
        section: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
        sectionHeader: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 },
        heading: {
          margin: 0, fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)',
        },
        sectionMeta: {
          marginLeft: 'auto', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)',
          fontVariantNumeric: 'tabular-nums',
        },
        panel: {
          border: panelBorder, borderRadius: '14px', overflow: 'hidden',
          background: 'var(--dsw-alias-bg-layer-1)', boxShadow: 'var(--dsw-shadow-lv2)',
        },
        serverGrid: {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px', padding: '14px', background: moduleSurface,
        },
        serverButton: (selected) => ({
          display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'stretch',
          minWidth: 0, padding: '12px 14px', textAlign: 'left', font: 'inherit',
          color: 'var(--dsw-alias-label-primary)', cursor: 'pointer', borderRadius: '12px',
          border: selected ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
          background: selected ? brandTint : 'var(--dsw-alias-bg-base)',
          boxShadow: selected
            ? '0 0 0 1px var(--dsw-alias-brand-primary), var(--dsw-shadow-lv1)'
            : 'var(--dsw-shadow-lv1)',
          transition: 'border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease',
        }),
        serverTop: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 },
        serverDot: (tone) => ({
          width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, background: toneDot(tone),
          boxShadow: `0 0 0 3px color-mix(in srgb, ${toneColor(tone)} 16%, transparent)`,
        }),
        serverName: {
          minWidth: 0, fontFamily: MONO, fontSize: '13px', fontWeight: 600,
          overflowWrap: 'anywhere',
        },
        selectedBadge: {
          marginLeft: 'auto', flexShrink: 0, padding: '0 8px', borderRadius: '999px',
          border: '1px solid var(--dsw-alias-brand-primary)', background: brandTint,
          color: 'var(--dsw-alias-brand-primary)', fontSize: '11px', lineHeight: '20px',
          fontWeight: 600,
        },
        serverMetaRow: {
          display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap',
          paddingLeft: '16px', fontSize: '12px',
        },
        serverStatus: (tone) => ({ fontWeight: 500, color: toneColor(tone) }),
        serverTools: { color: 'var(--dsw-alias-label-secondary)', fontVariantNumeric: 'tabular-nums' },
        serverSource: { color: 'var(--dsw-alias-label-secondary)', fontSize: '11px' },
        toolbar: {
          display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap',
          padding: '12px 14px', borderBottom: divider, background: moduleSurface,
        },
        searchBox: {
          display: 'flex', gap: '6px', alignItems: 'center', flex: '1 1 240px', minWidth: '180px',
        },
        search: {
          flex: '1 1 auto', minWidth: 0, height: '32px', boxSizing: 'border-box',
          padding: '0 10px', border: controlBorder, borderRadius: '9px',
          background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
          font: 'inherit', fontSize: '13px',
          boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)',
        },
        filters: { display: 'flex', gap: '4px', flexWrap: 'wrap' },
        filter: (active) => ({
          height: '30px', padding: '0 10px',
          border: active ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
          borderRadius: '8px', background: active ? brandTint : 'var(--dsw-alias-bg-base)',
          color: active ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
          font: 'inherit', fontSize: '12px', fontWeight: active ? 600 : 400, cursor: 'pointer',
        }),
        button: (primary, disabled) => ({
          height: '32px', padding: '0 12px', borderRadius: '9px', font: 'inherit', fontSize: '13px',
          border: primary ? '1px solid var(--dsw-alias-brand-primary)' : controlBorder,
          background: primary ? brandTint : 'var(--dsw-alias-bg-base)',
          color: primary ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-primary)',
          fontWeight: primary ? 600 : 400,
          cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1,
          boxShadow: disabled ? 'none' : 'var(--dsw-shadow-lv1)',
        }),
        count: {
          margin: 0, padding: '10px 14px', color: 'var(--dsw-alias-label-secondary)',
          fontSize: '12px', borderBottom: divider,
        },
        list: { maxHeight: '520px', overflowY: 'auto' },
        row: (first) => ({
          display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px',
          borderTop: first ? 'none' : divider,
        }),
        rowMain: { flex: '1 1 220px', minWidth: 0 },
        nameLine: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
        name: {
          fontFamily: MONO, fontSize: '12px', overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)',
        },
        badge: {
          padding: '0 6px', borderRadius: '999px', fontSize: '11px', lineHeight: '18px',
          border: divider, background: moduleSurface, color: 'var(--dsw-alias-label-secondary)',
        },
        description: {
          margin: '2px 0 0', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px',
          lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          overflow: 'hidden', overflowWrap: 'anywhere',
        },
        rowActions: { display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' },
        linkButton: {
          padding: 0, border: 0, background: 'none', font: 'inherit', fontSize: '12px',
          color: 'var(--dsw-alias-brand-primary)', cursor: 'pointer',
        },
        clearButton: {
          height: '32px', padding: '0 6px', border: 0, background: 'none',
          color: 'var(--dsw-alias-brand-primary)', font: 'inherit', fontSize: '12px',
          cursor: 'pointer', flexShrink: 0,
        },
        stateLabel: (ask) => ({
          display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px',
          color: ask ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
        }),
        switchTrack: (ask, disabled) => ({
          boxSizing: 'border-box', width: '36px', height: '20px', padding: '2px',
          border: '1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)',
          borderRadius: '999px', display: 'inline-flex', alignItems: 'center',
          background: ask ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
          cursor: disabled ? 'default' : 'pointer', flexShrink: 0, opacity: disabled ? 0.5 : 1,
          boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent)',
        }),
        switchThumb: (ask) => ({
          display: 'block', width: '16px', height: '16px', borderRadius: '50%',
          background: 'var(--dsw-alias-bg-base)', transition: 'transform 120ms ease',
          transform: ask ? 'translateX(16px)' : 'translateX(0)',
          boxShadow: '0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent)',
        }),
        dot: (ask) => ({
          width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
          background: ask ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-state-success-primary)',
        }),
        state: {
          padding: '22px 12px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: '13px',
        },
        serverState: {
          padding: '14px 12px', textAlign: 'center', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px',
        },
        stateStack: { display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' },
        actionBar: {
          position: 'sticky', top: 0, zIndex: 2, display: 'flex', gap: '8px',
          alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px',
          border: panelBorder, borderRadius: '12px', background: moduleSurface,
          boxShadow: 'var(--dsw-shadow-lv1)',
        },
        status: (error) => ({
          fontSize: '12px', color: error ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-secondary)',
          minHeight: '18px',
        }),
        spacer: { flex: 1 },
        details: {
          border: panelBorder, borderRadius: '12px', padding: '12px 14px',
          background: 'var(--dsw-alias-bg-layer-1)', boxShadow: 'var(--dsw-shadow-lv1)',
        },
        summary: { cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--dsw-alias-label-primary)' },
        field: { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '10px' },
        fieldLabel: { fontSize: '12px', color: 'var(--dsw-alias-label-primary)' },
        hint: { margin: '0 0 2px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary)' },
        textarea: {
          boxSizing: 'border-box', width: '100%', padding: '8px 10px', resize: 'vertical',
          border: controlBorder, borderRadius: '9px', background: 'var(--dsw-alias-bg-base)',
          color: 'var(--dsw-alias-label-primary)', fontFamily: MONO,
          fontSize: '12px', lineHeight: 1.5,
          boxShadow: 'inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)',
        },
      };
    }

    const styles = createStyles();

    function ApprovalPage(props) {
      const { t, view, form } = props;
      const state = form && form.state;
      const status = state ? state.status : 'unavailable';
      const ready = status === 'ready' && state && state.value && typeof state.value === 'object';
      const writable = Boolean(ready && state.writable);
      const revision = state ? state.revision : undefined;
      const revisionNumber = typeof revision === 'number' ? revision : undefined;
      const values = ready ? state.value : {};

      const [catalogState, setCatalogState] = useState({ status: 'loading', items: [], servers: [] });
      const [selectedServer, setSelectedServer] = useState(null);
      const [reloadKey, setReloadKey] = useState(0);
      const [query, setQuery] = useState('');
      const [filter, setFilter] = useState('all');
      const [draft, setDraft] = useState(null);
      const [saving, setSaving] = useState(false);
      const [message, setMessage] = useState(null);
      const refreshButtonRef = useRef(null);
      const pendingFocusRef = useRef(false);
      const pollSignatureRef = useRef('');

      useEffect(() => {
        if (view !== 'page') return undefined;
        let cancelled = false;
        const controller = new AbortController();
        setCatalogState({ status: 'loading', items: [], servers: [] });
        fetch(CATALOG_REFRESH_URL, {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          headers: { accept: 'application/json' }, signal: controller.signal,
        }).then(async response => {
          if (!response.ok) throw new Error('catalog request failed');
          const body = await response.json();
          if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error('invalid catalog response');
          const catalog = normalizeCatalog(body);
          if (!cancelled) {
            pollSignatureRef.current = catalogSignature(catalog);
            setCatalogState({ status: 'ready', items: catalog.tools, servers: catalog.servers });
            setSelectedServer(previous => chooseDefaultServer(catalog.servers, previous));
          }
        }).catch(error => {
          if (!cancelled && (!error || error.name !== 'AbortError')) {
            setCatalogState({ status: 'error', items: [], servers: [] });
          }
        });
        return () => { cancelled = true; controller.abort(); };
      }, [view, reloadKey]);

      useEffect(() => {
        if (!pendingFocusRef.current) return;
        pendingFocusRef.current = false;
        if (refreshButtonRef.current && typeof refreshButtonRef.current.focus === 'function') {
          refreshButtonRef.current.focus();
        }
      }, [catalogState.status]);

      useEffect(() => {
        if (view !== 'page' || catalogState.status !== 'ready') return undefined;
        let cancelled = false;
        let inFlight = false;
        const controller = new AbortController();
        const poll = () => {
          if (cancelled || inFlight) return;
          inFlight = true;
          fetch(TOOLS_URL, {
            method: 'GET', credentials: 'same-origin', cache: 'no-store',
            headers: { accept: 'application/json' }, signal: controller.signal,
          }).then(async response => {
            if (!response.ok) throw new Error('catalog poll failed');
            const body = await response.json();
            if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error('invalid catalog response');
            return normalizeCatalog(body);
          }).then(catalog => {
            if (cancelled) return;
            const signature = catalogSignature(catalog);
            if (signature === pollSignatureRef.current) return;
            pollSignatureRef.current = signature;
            setCatalogState({ status: 'ready', items: catalog.tools, servers: catalog.servers });
            setSelectedServer(previous => chooseDefaultServer(catalog.servers, previous));
          }).catch(() => {
            // Keep the last good snapshot on a transient status poll failure.
          }).finally(() => {
            inFlight = false;
          });
        };
        const timer = setInterval(poll, STATUS_POLL_MS);
        return () => {
          cancelled = true;
          clearInterval(timer);
          controller.abort();
        };
      }, [view, catalogState.status]);

      const saved = useMemo(() => ({
        confirmPatterns: normalizeStrings(values.confirmPatterns),
        exemptPatterns: normalizeStrings(values.exemptPatterns),
        toolOverrides: normalizeOverrides(values.toolOverrides),
      }), [values]);
      const savedSignature = useMemo(() => ({
        confirmPatterns: JSON.stringify(saved.confirmPatterns),
        exemptPatterns: JSON.stringify(saved.exemptPatterns),
        toolOverrides: overrideSignature(saved.toolOverrides),
      }), [saved]);

      useEffect(() => {
        setDraft(null);
      }, [revisionNumber]);

      const working = draft || makeDraft(saved);
      const confirmPatterns = useMemo(() => parsePatterns(working.confirmText), [working.confirmText]);
      const exemptPatterns = useMemo(() => parsePatterns(working.exemptText), [working.exemptText]);
      const overrideMap = useMemo(
        () => new Map(working.toolOverrides.map(entry => [entry.name, entry.mode])),
        [working.toolOverrides],
      );
      const dirty = !sameStrings(confirmPatterns, saved.confirmPatterns)
        || !sameStrings(exemptPatterns, saved.exemptPatterns)
        || overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides;
      const canEdit = writable && !saving;

      const allRows = useMemo(() => catalogState.items.map(tool => {
        const displayName = tool.displayName || toolDisplayName(tool.name, tool.server);
        const baseMode = patternMode(tool.name, confirmPatterns, exemptPatterns, displayName);
        const override = overrideMap.get(tool.name);
        return {
          name: tool.name,
          displayName,
          description: tool.description,
          server: tool.server,
          mode: override === undefined ? baseMode : override,
          overridden: override !== undefined,
        };
      }), [catalogState.items, confirmPatterns, exemptPatterns, overrideMap]);
      const selectedServerInfo = catalogState.servers.find(server => server.name === selectedServer) || null;
      const rows = useMemo(
        () => (selectedServerInfo !== null && selectedServerInfo.state === 'connected'
          ? allRows.filter(row => row.server === selectedServerInfo.name)
          : []),
        [allRows, selectedServerInfo],
      );
      const serverToolCounts = useMemo(() => {
        const counts = new Map();
        for (const server of catalogState.servers) {
          counts.set(server.name, toolsForConnectedServer(catalogState.items, server).length);
        }
        return counts;
      }, [catalogState.items, catalogState.servers]);
      const onlineCount = catalogState.servers.reduce(
        (count, server) => count + (server.state === 'connected' ? 1 : 0), 0,
      );
      const askCount = rows.reduce((count, row) => count + (row.mode === 'ask' ? 1 : 0), 0);
      const allowCount = rows.length - askCount;
      const normalizedQuery = query.trim().toLowerCase();
      const visibleRows = rows.filter(row => {
        if (filter === 'ask' && row.mode !== 'ask') return false;
        if (filter === 'allow' && row.mode !== 'allow') return false;
        if (normalizedQuery === '') return true;
        return row.name.toLowerCase().includes(normalizedQuery)
          || row.displayName.toLowerCase().includes(normalizedQuery)
          || row.description.toLowerCase().includes(normalizedQuery);
      });
      const hasActiveView = normalizedQuery !== '' || filter !== 'all';

      const clearMessage = useCallback(() => setMessage(null), []);
      const changePattern = useCallback((field, text) => {
        setDraft(previous => {
          const next = previous || makeDraft(saved);
          return { ...next, [field]: text };
        });
        clearMessage();
      }, [saved, clearMessage]);
      const toggleTool = useCallback((name, alias) => {
        setDraft(previous => {
          const current = previous || makeDraft(saved);
          const baseMode = patternMode(
            name,
            parsePatterns(current.confirmText),
            parsePatterns(current.exemptText),
            alias,
          );
          const existing = current.toolOverrides.find(entry => entry.name === name);
          const currentMode = existing ? existing.mode : baseMode;
          const nextMode = currentMode === 'ask' ? 'allow' : 'ask';
          const overrides = current.toolOverrides.filter(entry => entry.name !== name);
          if (nextMode !== baseMode) overrides.push({ name, mode: nextMode });
          overrides.sort((left, right) => left.name.localeCompare(right.name));
          return { ...current, toolOverrides: overrides };
        });
        clearMessage();
      }, [saved, clearMessage]);
      const resetTool = useCallback((name) => {
        setDraft(previous => {
          const current = previous || makeDraft(saved);
          return {
            ...current,
            toolOverrides: current.toolOverrides.filter(entry => entry.name !== name),
          };
        });
        clearMessage();
      }, [saved, clearMessage]);
      const resetAllTools = useCallback(() => {
        setDraft(previous => ({ ...(previous || makeDraft(saved)), toolOverrides: [] }));
        clearMessage();
      }, [saved, clearMessage]);
      const discard = useCallback(() => {
        setDraft(null);
        clearMessage();
      }, [clearMessage]);
      const save = useCallback(async () => {
        if (!ready || !writable || saving || !dirty || !form) return;
        const nextConfirm = parsePatterns(working.confirmText);
        const nextExempt = parsePatterns(working.exemptText);
        const ops = [];
        if (!sameStrings(nextConfirm, saved.confirmPatterns)) {
          ops.push({ op: 'set', path: ['confirmPatterns'], value: nextConfirm });
        }
        if (!sameStrings(nextExempt, saved.exemptPatterns)) {
          ops.push({ op: 'set', path: ['exemptPatterns'], value: nextExempt });
        }
        if (overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides) {
          ops.push({ op: 'set', path: ['toolOverrides'], value: working.toolOverrides });
        }
        if (ops.length === 0) {
          setDraft(null);
          return;
        }
        setSaving(true);
        setMessage(null);
        try {
          const accepted = await form.mutate(ops, revisionNumber);
          if (accepted) {
            setDraft(null);
            setMessage('saved');
          } else {
            setMessage('saveFailed');
          }
        } catch {
          setMessage('saveFailed');
        } finally {
          setSaving(false);
        }
      }, [ready, writable, saving, dirty, form, working, saved, savedSignature, revisionNumber]);

      if (view === 'summary') return t('summary');

      if (status === 'loading') {
        return h('div', { style: styles.root }, h('p', { style: styles.intro }, t('loading')));
      }
      if (status === 'unavailable' || !form) {
        return h('div', { style: styles.root }, h('p', { style: styles.intro }, t('unavailable')));
      }

      const statusText = message === 'saved' || message === 'saveFailed'
        ? t(message)
        : dirty ? t('unsaved') : '';
      const statusError = message === 'saveFailed';

      const refreshingCatalog = catalogState.status === 'loading';
      const refreshCatalog = () => {
        pendingFocusRef.current = true;
        setReloadKey(value => value + 1);
      };

      const actionBar = h('div', { style: styles.actionBar },
        h('button', {
          type: 'button', style: styles.button(false, !canEdit || working.toolOverrides.length === 0),
          disabled: !canEdit || working.toolOverrides.length === 0,
          onClick: resetAllTools,
        }, t('resetAll', { count: working.toolOverrides.length })),
        h('span', { style: styles.spacer }),
        h('span', { style: styles.status(statusError), role: 'status' }, statusText),
        h('button', {
          type: 'button', style: styles.button(false, !canEdit || !dirty), disabled: !canEdit || !dirty,
          onClick: discard,
        }, t('discard')),
        h('button', {
          type: 'button', style: styles.button(true, !canEdit || !dirty || saving),
          disabled: !canEdit || !dirty || saving, onClick: () => { void save(); },
        }, saving ? t('saving') : t('save')),
      );

      let serversBody;
      if (catalogState.status === 'loading') {
        serversBody = h('div', { style: styles.serverState, role: 'status' }, t('serversLoading'));
      } else if (catalogState.status === 'error') {
        serversBody = h('div', { style: styles.state },
          h('div', { style: styles.stateStack, role: 'alert' },
            h('span', null, t('loadError')),
            h('button', {
              type: 'button', style: styles.button(false, false),
              onClick: refreshCatalog,
            }, t('retry')),
          ),
        );
      } else if (catalogState.servers.length === 0) {
        serversBody = h('div', { style: styles.serverState, role: 'status' }, t('emptyServers'));
      } else {
        serversBody = h('div', { style: styles.serverGrid, role: 'group', 'aria-label': t('serversHeading') },
          ...catalogState.servers.map(server => {
            const selected = selectedServerInfo !== null && server.name === selectedServerInfo.name;
            const meta = serverMeta(server.state);
            return h('button', {
              key: server.name, type: 'button', style: styles.serverButton(selected),
              'aria-pressed': selected, title: t('selectServerLabel', { name: server.name }),
              onClick: () => setSelectedServer(server.name),
            },
              h('span', { style: styles.serverTop },
                h('span', { style: styles.serverDot(meta.tone), 'aria-hidden': true }),
                h('span', { style: styles.serverName }, server.name),
                selected ? h('span', { style: styles.selectedBadge }, t('selectedTag')) : null,
              ),
              h('span', { style: styles.serverMetaRow },
                h('span', { style: styles.serverStatus(meta.tone) }, t(meta.label)),
                h('span', { style: styles.serverTools },
                  t('serverToolsCount', { count: serverToolCounts.get(server.name) || 0 })),
                server.source === 'tools'
                  ? h('span', { style: styles.serverSource }, t('sourceTools'))
                  : null,
              ),
            );
          }),
        );
      }

      const serverSection = h('section', { style: styles.section, 'aria-labelledby': SERVERS_HEADING_ID },
        h('div', { style: styles.sectionHeader },
          h('h3', { id: SERVERS_HEADING_ID, style: styles.heading }, t('serversHeading')),
          h('span', { style: styles.sectionMeta, role: 'status', 'aria-live': 'polite' },
            catalogState.status === 'ready'
              ? t('serversSummary', { servers: catalogState.servers.length, online: onlineCount })
              : ''),
          h('button', {
            ref: refreshButtonRef, type: 'button',
            style: styles.button(false, saving || refreshingCatalog),
            'aria-disabled': saving || refreshingCatalog,
            onClick: () => {
              if (!saving && !refreshingCatalog) refreshCatalog();
            },
          }, t('refresh')),
        ),
        h('div', { style: styles.panel, 'aria-busy': refreshingCatalog }, serversBody),
      );

      let toolsSection = null;
      if (catalogState.status === 'ready' && selectedServerInfo !== null) {
        const toolbar = h('div', { style: styles.toolbar },
          h('div', { style: styles.searchBox },
            h('input', {
              type: 'search', value: query, style: styles.search,
              'aria-label': t('searchLabel'), placeholder: t('searchPlaceholder'),
              onChange: event => setQuery(event.target.value),
            }),
            query !== '' ? h('button', {
              type: 'button', style: styles.clearButton, onClick: () => setQuery(''),
            }, t('clear')) : null,
          ),
          h('div', { style: styles.filters, role: 'group', 'aria-label': t('toolsHeading') },
            ...[['all', 'filterAll'], ['ask', 'filterAsk'], ['allow', 'filterAllow']].map(([key, labelKey]) =>
              h('button', {
                key, type: 'button', style: styles.filter(filter === key),
                'aria-pressed': filter === key, onClick: () => setFilter(key),
              }, t(labelKey))),
          ),
        );

        let toolsBody;
        if (rows.length === 0) {
          toolsBody = h('div', { style: styles.state, role: 'status' },
            t(serverEmptyHint(selectedServerInfo.state)));
        } else if (visibleRows.length === 0) {
          toolsBody = h('div', { style: styles.state, role: 'status' }, t('noMatches'));
        } else {
          toolsBody = h('div', { style: styles.list, role: 'list' },
            ...visibleRows.map((row, index) => h('div', {
              key: row.name, style: styles.row(index === 0), role: 'listitem',
            },
              h('div', { style: styles.rowMain },
                h('div', { style: styles.nameLine },
                  h('span', { style: styles.name, title: row.name }, row.displayName),
                  row.overridden ? h('span', { style: styles.badge }, t('custom')) : null,
                ),
                row.description
                  ? h('p', { style: styles.description, title: row.description }, row.description)
                  : null,
              ),
              h('div', { style: styles.rowActions },
                row.overridden ? h('button', {
                  type: 'button', style: styles.linkButton, disabled: !canEdit,
                  'aria-label': t('resetToolLabel', { name: row.displayName }),
                  onClick: () => resetTool(row.name),
                }, t('resetTool')) : null,
                h('span', { style: styles.stateLabel(row.mode === 'ask') },
                  h('span', { style: styles.dot(row.mode === 'ask'), 'aria-hidden': true }),
                  h('span', null, t(row.mode === 'ask' ? 'ask' : 'allow')),
                ),
                h('button', {
                  type: 'button', role: 'switch', 'aria-checked': row.mode === 'ask',
                  'aria-label': t('toggleLabel', { name: row.displayName }),
                  title: t('switchTitle'),
                  style: styles.switchTrack(row.mode === 'ask', !canEdit), disabled: !canEdit,
                  onClick: () => toggleTool(row.name, row.displayName),
                },
                  h('span', { style: styles.switchThumb(row.mode === 'ask'), 'aria-hidden': true }),
                ),
              ),
            )),
          );
        }

        toolsSection = h('section', { style: styles.section, 'aria-labelledby': TOOLS_HEADING_ID },
          h('div', { style: styles.sectionHeader },
            h('h3', { id: TOOLS_HEADING_ID, style: styles.heading }, t('toolsHeading')),
            h('span', { style: { ...styles.sectionMeta, fontFamily: MONO } },
              t('toolsForServer', { server: selectedServerInfo.name, count: rows.length })),
          ),
          h('div', { style: styles.panel },
            toolbar,
            h('p', { style: styles.count }, hasActiveView
              ? t('countFiltered', {
                  visible: visibleRows.length, tools: rows.length, ask: askCount, allow: allowCount,
                })
              : t('countAll', { tools: rows.length, ask: askCount, allow: allowCount })),
            toolsBody,
          ),
        );
      }

      return h('div', { style: styles.root },
        h('p', { style: styles.intro }, t('intro')),
        actionBar,
        serverSection,
        toolsSection,
        h('details', { style: styles.details },
          h('summary', { style: styles.summary },
            `${t('advanced')} · ${t('patternCount', { confirm: confirmPatterns.length, exempt: exemptPatterns.length })}`),
          h('label', { style: styles.field },
            h('span', { style: styles.fieldLabel }, t('confirmPatternsLabel')),
            h('span', { style: styles.hint }, t('confirmPatternsHint')),
            h('textarea', {
              style: styles.textarea, rows: 3, spellCheck: false, value: working.confirmText,
              readOnly: !canEdit, disabled: !canEdit,
              onChange: event => changePattern('confirmText', event.target.value),
            }),
          ),
          h('label', { style: styles.field },
            h('span', { style: styles.fieldLabel }, t('exemptPatternsLabel')),
            h('span', { style: styles.hint }, t('exemptPatternsHint')),
            h('textarea', {
              style: styles.textarea, rows: 3, spellCheck: false, value: working.exemptText,
              readOnly: !canEdit, disabled: !canEdit,
              onChange: event => changePattern('exemptText', event.target.value),
            }),
          ),
        ),
        !writable ? h('p', { style: styles.intro, role: 'status' }, t('readOnly')) : null,
      );
    }

    const plugin = {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const slots = ctx.get('slots');
        const locale = ctx.get('locale');
        if (slots === undefined || locale === undefined) return;
        ctx.effect(() => locale.register(NS, { zh, en }), 'dsh-mcp-approval: locale');
        slots.inject('plugins.row.config', () => slots.register({
          name: 'plugins.row.config',
          key: SLOT_KEY,
          locale: NS,
        }, ApprovalPage));
      },
    };

    // Pure helpers exposed for the Node test suite without adding DOM dependencies.
    Object.defineProperty(plugin, '_internals', {
      enumerable: false,
      value: {
        normalizeCatalog,
        normalizeTools,
        normalizeServers,
        normalizeServerState,
        serverMeta,
        serverEmptyHint,
        inferServerName,
        chooseDefaultServer,
        catalogSignature,
        normalizeOverrides,
        patternMode,
        toolDisplayName,
        toolsForConnectedServer,
      },
    });

    return plugin;
  },
});
