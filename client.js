(() => {
  // shared/mcp-states.js
  var MANAGED_SERVER_STATES = Object.freeze([
    "connected",
    "connecting",
    "reconnecting",
    "waiting-credentials",
    "waiting-authorization",
    "disabled",
    "failed",
    "closed"
  ]);
  var RETRYABLE_MANAGED_SERVER_STATES = Object.freeze(["failed", "closed", "reconnecting"]);

  // src/client/constants.js
  var NS = "dshMcpApproval";
  var ENTRY_ID = "dsh-mcp-approval";
  var SLOT_KEY = "dsh-mcp-approval#dsh-mcp-approval";
  var TOOLS_URL = "/dsh-mcp-approval/tools";
  var CATALOG_REFRESH_URL = "/dsh-mcp-approval/refresh";
  var STATUS_POLL_MS = 2e3;
  var SERVERS_HEADING_ID = "dsh-mcp-approval-servers-heading";
  var TOOLS_HEADING_ID = "dsh-mcp-approval-tools-heading";
  var STATE_APPEARANCE = {
    connected: { label: "statusConnected", tone: "success" },
    connecting: { label: "statusConnecting", tone: "warn" },
    reconnecting: { label: "statusReconnecting", tone: "error" },
    "waiting-credentials": { label: "statusWaitingCredentials", tone: "warn" },
    "waiting-authorization": { label: "statusWaitingAuthorization", tone: "warn" },
    disabled: { label: "statusDisabled", tone: "idle" },
    failed: { label: "statusFailed", tone: "error" },
    closed: { label: "statusClosed", tone: "error" },
    unreachable: { label: "statusUnreachable", tone: "error" },
    unknown: { label: "statusUnknown", tone: "idle" }
  };
  var STATE_EMPTY_HINT = {
    connected: "noTools",
    connecting: "hintConnecting",
    reconnecting: "hintReconnecting",
    "waiting-credentials": "hintWaitingCredentials",
    "waiting-authorization": "hintWaitingAuthorization",
    disabled: "hintDisabled",
    failed: "hintFailed",
    closed: "hintClosed",
    unreachable: "hintUnreachable",
    unknown: "hintUnknown"
  };
  var CLIENT_ONLY_SERVER_STATES = Object.freeze(["unreachable", "unknown"]);
  var CLIENT_STATES = [...MANAGED_SERVER_STATES, ...CLIENT_ONLY_SERVER_STATES];
  var SERVER_STATE_META = Object.fromEntries(
    CLIENT_STATES.map((state) => [state, STATE_APPEARANCE[state]])
  );
  var SERVER_EMPTY_HINT = Object.fromEntries(
    CLIENT_STATES.map((state) => [state, STATE_EMPTY_HINT[state]])
  );
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

  // src/client/host-adapter.js
  var SLOT_PLUGINS_ROW = "plugins.row.config";
  var SLOT_SETTINGS_SECTION = "settings.section";
  var CLIENT_SERVICE_NAMES = Object.freeze(["slots", "locale", "configForms"]);
  function defineClientModule({ id, initRuntime: initRuntime2, createPlugin }) {
    const loader = globalThis.window?.__ModuleLoader__;
    if (loader === void 0 || typeof loader.load !== "function") {
      throw new Error("DSH client module loader is not available");
    }
    loader.load({
      id,
      factory(require2) {
        initRuntime2(require2("react"));
        return createPlugin();
      }
    });
  }
  function readClientService(ctx, name) {
    return typeof ctx?.get === "function" ? ctx.get(name) : void 0;
  }
  function registerLocale(locale, dictionaries) {
    return locale.register(NS, dictionaries);
  }
  function canBindLocale(locale) {
    return typeof locale.bind === "function";
  }
  function localeTranslator(locale) {
    return (key) => locale.bind(NS)(key);
  }
  function injectSlot(slots, name, callback) {
    return slots.inject(name, callback);
  }
  function registerSlot(slots, registration, component) {
    return slots.register(registration, component);
  }
  function readConfigForm(configForms) {
    if (configForms === void 0 || configForms === null || typeof configForms.get !== "function") return void 0;
    return configForms.get(ENTRY_ID);
  }
  function readConfigSnapshot(controller) {
    return controller.getSnapshot();
  }
  function subscribeConfig(controller, listener) {
    return controller.subscribe(listener);
  }
  function mutateConfig(controller, ops, revision) {
    return controller.mutate(ops, revision);
  }
  function createFormView(controller, state) {
    return {
      state,
      mutate: (ops, revision) => mutateConfig(controller, ops, revision)
    };
  }
  function readFormFields(form) {
    const state = form && form.state;
    const status = state ? state.status : "unavailable";
    const ready = status === "ready" && state && state.value && typeof state.value === "object";
    const writable = Boolean(ready && state.writable);
    const revision = state ? state.revision : void 0;
    const revisionNumber = typeof revision === "number" ? revision : void 0;
    const values = ready ? state.value : {};
    return { status, ready, writable, revisionNumber, values };
  }
  function submitForm(form, ops, revision) {
    if (form === void 0 || form === null || typeof form.mutate !== "function") return Promise.resolve(false);
    return form.mutate(ops, revision);
  }
  function isPageHidden() {
    return typeof document !== "undefined" && document.hidden === true;
  }
  function onVisibilityChange(listener) {
    if (typeof document === "undefined" || typeof document.addEventListener !== "function") return () => {
    };
    const handler = () => listener();
    document.addEventListener("visibilitychange", handler);
    return () => {
      if (typeof document.removeEventListener === "function") {
        document.removeEventListener("visibilitychange", handler);
      }
    };
  }
  async function fetchJson(url, { method = "GET", signal } = {}) {
    const response = await fetch(url, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: { accept: "application/json" },
      signal
    });
    if (!response.ok) throw new Error(`request failed with status ${response.status}`);
    return response.json();
  }

  // src/client/runtime.js
  var h;
  var useCallback;
  var useEffect;
  var useMemo;
  var useRef;
  var useState;
  function initRuntime(React) {
    h = React.createElement;
    useCallback = React.useCallback;
    useEffect = React.useEffect;
    useMemo = React.useMemo;
    useRef = React.useRef;
    useState = React.useState;
  }

  // src/client/locales.js
  var zh = {
    settingsNav: "MCP \u5DE5\u5177\u5BA1\u6279",
    summary: "\u5148\u67E5\u770B MCP \u670D\u52A1\u5668\u7684\u5728\u7EBF\u72B6\u6001\uFF0C\u518D\u6309\u6240\u9009\u670D\u52A1\u5668\u914D\u7F6E\u5404\u4E2A MCP \u5DE5\u5177\u7684\u8C03\u7528\u524D\u786E\u8BA4\u65B9\u5F0F\u3002",
    intro: "\u5148\u786E\u8BA4 MCP \u670D\u52A1\u5668\u7684\u5728\u7EBF\u60C5\u51B5\uFF0C\u518D\u9009\u62E9\u4E00\u53F0\u670D\u52A1\u5668\u67E5\u770B\u5E76\u914D\u7F6E\u5B83\u7684\u5DE5\u5177\u3002\u9ED8\u8BA4\u60C5\u51B5\u4E0B\uFF0C\u6240\u6709 MCP \u5DE5\u5177\u90FD\u9700\u8981\u786E\u8BA4\uFF1B\u5355\u9879\u8BBE\u7F6E\u4F18\u5148\u4E8E\u9AD8\u7EA7\u6A21\u5F0F\u89C4\u5219\uFF0C\u5E76\u5728\u4FDD\u5B58\u540E\u751F\u6548\u3002",
    loading: "\u6B63\u5728\u52A0\u8F7D\u2026",
    serversHeading: "MCP \u670D\u52A1\u5668",
    serversLoading: "\u6B63\u5728\u8BFB\u53D6 MCP \u670D\u52A1\u5668\u72B6\u6001\u2026",
    serversSummary: "\u5171 {servers} \u4E2A MCP \u670D\u52A1\u5668 \xB7 {online} \u4E2A\u5728\u7EBF",
    selectedTag: "\u5DF2\u9009",
    sourceTools: "\u4ECE\u5DE5\u5177\u53D1\u73B0",
    statusConnected: "\u5728\u7EBF",
    statusConnecting: "\u8FDE\u63A5\u4E2D",
    statusReconnecting: "\u79BB\u7EBF",
    statusWaitingCredentials: "\u7B49\u5F85\u51ED\u636E",
    statusWaitingAuthorization: "\u7B49\u5F85\u6388\u6743",
    statusDisabled: "\u5DF2\u505C\u7528",
    statusFailed: "\u79BB\u7EBF\uFF08\u5F02\u5E38\uFF09",
    statusClosed: "\u79BB\u7EBF",
    statusUnreachable: "\u79BB\u7EBF\uFF08\u65E0\u54CD\u5E94\uFF09",
    statusUnknown: "\u72B6\u6001\u672A\u77E5",
    serverToolsCount: "{count} \u4E2A\u5DE5\u5177",
    selectServerLabel: "\u9009\u62E9 MCP \u670D\u52A1\u5668 {name}",
    toolsHeading: "MCP \u5DE5\u5177",
    toolsForServer: "{server} \xB7 {count} \u4E2A\u5DE5\u5177",
    searchPlaceholder: "\u641C\u7D22\u5DE5\u5177\u540D\u79F0\u6216\u8BF4\u660E",
    searchLabel: "\u641C\u7D22 MCP \u5DE5\u5177",
    clear: "\u6E05\u9664",
    refresh: "\u5237\u65B0",
    loadingTools: "\u6B63\u5728\u8BFB\u53D6\u5F53\u524D MCP \u5DE5\u5177\u2026",
    loadError: "\u65E0\u6CD5\u8BFB\u53D6 MCP \u670D\u52A1\u5668\u548C\u5DE5\u5177\u5217\u8868\u3002\u8BF7\u786E\u8BA4\u63D2\u4EF6\u5BBF\u4E3B\u90E8\u5206\u6B63\u5728\u8FD0\u884C\uFF0C\u7136\u540E\u91CD\u8BD5\u3002",
    retry: "\u91CD\u8BD5",
    emptyServers: "\u5F53\u524D\u6CA1\u6709\u5DF2\u914D\u7F6E\u7684 MCP \u670D\u52A1\u5668\u3002\u8BF7\u5148\u914D\u7F6E\u5E76\u542F\u7528 MCP \u670D\u52A1\u5668\uFF0C\u7136\u540E\u5237\u65B0\u3002",
    noTools: "\u8FD9\u4E2A MCP \u670D\u52A1\u5668\u5F53\u524D\u6CA1\u6709\u63D0\u4F9B\u5DE5\u5177\u3002",
    hintConnecting: "\u8BE5 MCP \u670D\u52A1\u5668\u6B63\u5728\u8FDE\u63A5\uFF0C\u8FDE\u63A5\u5B8C\u6210\u540E\u4F1A\u81EA\u52A8\u663E\u793A\u5DE5\u5177\u3002",
    hintReconnecting: "\u8BE5 MCP \u670D\u52A1\u5668\u5F53\u524D\u79BB\u7EBF\uFF1B\u6062\u590D\u540E\u70B9\u51FB\u201C\u5237\u65B0\u201D\u53EF\u91CD\u65B0\u8FDE\u63A5\u3002",
    hintWaitingCredentials: "\u8BE5 MCP \u670D\u52A1\u5668\u6B63\u5728\u7B49\u5F85\u51ED\u636E\uFF0C\u914D\u7F6E\u5B8C\u6210\u540E\u4F1A\u81EA\u52A8\u663E\u793A\u5DE5\u5177\u3002",
    hintWaitingAuthorization: "\u8BE5 MCP \u670D\u52A1\u5668\u6B63\u5728\u7B49\u5F85\u6388\u6743\uFF0C\u5B8C\u6210\u6388\u6743\u540E\u4F1A\u81EA\u52A8\u663E\u793A\u5DE5\u5177\u3002",
    hintDisabled: "\u8BE5 MCP \u670D\u52A1\u5668\u5DF2\u505C\u7528\uFF0C\u542F\u7528\u5E76\u8FDE\u63A5\u540E\u53EF\u67E5\u770B\u5DE5\u5177\u3002",
    hintFailed: "\u8BE5 MCP \u670D\u52A1\u5668\u5F53\u524D\u79BB\u7EBF\uFF08\u8FDE\u63A5\u5F02\u5E38\uFF09\uFF0C\u6062\u590D\u540E\u70B9\u51FB\u201C\u5237\u65B0\u201D\u53EF\u91CD\u65B0\u8FDE\u63A5\u3002",
    hintClosed: "\u8BE5 MCP \u670D\u52A1\u5668\u5F53\u524D\u79BB\u7EBF\uFF0C\u70B9\u51FB\u201C\u5237\u65B0\u201D\u53EF\u91CD\u65B0\u8FDE\u63A5\u3002",
    hintUnreachable: "\u8BE5 MCP \u7AEF\u70B9\u6CA1\u6709\u54CD\u5E94\u5065\u5EB7\u68C0\u67E5\uFF0C\u5DE5\u5177\u5DF2\u6682\u65F6\u9690\u85CF\uFF1B\u7AEF\u70B9\u6062\u590D\u54CD\u5E94\u540E\u4F1A\u81EA\u52A8\u663E\u793A\u5DE5\u5177\u3002",
    hintUnknown: "\u65E0\u6CD5\u786E\u5B9A\u8BE5 MCP \u670D\u52A1\u5668\u7684\u5728\u7EBF\u72B6\u6001\uFF0C\u5F53\u524D\u6CA1\u6709\u53EF\u663E\u793A\u7684\u5DE5\u5177\u3002",
    noMatches: "\u6240\u9009\u670D\u52A1\u5668\u4E2D\u6CA1\u6709\u5339\u914D\u5F53\u524D\u641C\u7D22\u548C\u7B5B\u9009\u7684\u5DE5\u5177\u3002",
    filterAll: "\u5168\u90E8",
    filterAsk: "\u9700\u786E\u8BA4",
    filterAllow: "\u76F4\u63A5\u653E\u884C",
    ask: "\u9700\u786E\u8BA4",
    allow: "\u76F4\u63A5\u653E\u884C",
    custom: "\u5355\u9879\u8BBE\u7F6E",
    resetTool: "\u6062\u590D\u9ED8\u8BA4\u89C4\u5219",
    resetToolLabel: "\u6E05\u9664 {name} \u7684\u5355\u9879\u8BBE\u7F6E",
    resetAll: "\u6E05\u9664\u5168\u90E8\u5355\u9879\u8BBE\u7F6E\uFF08{count}\uFF09",
    countAll: "\u8BE5\u670D\u52A1\u5668\u5171 {tools} \u4E2A\u5DE5\u5177\uFF1A{ask} \u4E2A\u9700\u786E\u8BA4\uFF0C{allow} \u4E2A\u76F4\u63A5\u653E\u884C\u3002",
    countFiltered: "\u663E\u793A {visible} / {tools} \u4E2A\u5DE5\u5177\uFF1B\u8BE5\u670D\u52A1\u5668\u5168\u90E8\u5DE5\u5177\u4E2D {ask} \u4E2A\u9700\u786E\u8BA4\uFF0C{allow} \u4E2A\u76F4\u63A5\u653E\u884C\u3002",
    toggleLabel: "\u66F4\u6539 {name} \u7684\u8C03\u7528\u524D\u786E\u8BA4\u8BBE\u7F6E",
    switchTitle: "\u6253\u5F00\uFF1A\u8C03\u7528\u524D\u786E\u8BA4\uFF1B\u5173\u95ED\uFF1A\u76F4\u63A5\u653E\u884C",
    unsaved: "\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539",
    saved: "\u5DF2\u4FDD\u5B58",
    saveFailed: "\u4FDD\u5B58\u5931\u8D25\uFF0C\u914D\u7F6E\u672A\u66F4\u6539\u3002\u8BF7\u91CD\u8BD5\u3002",
    save: "\u4FDD\u5B58",
    saving: "\u6B63\u5728\u4FDD\u5B58\u2026",
    discard: "\u653E\u5F03\u66F4\u6539",
    readOnly: "\u5F53\u524D\u914D\u7F6E\u4E0D\u53EF\u5199\u3002",
    unavailable: "\u5F53\u524D\u65E0\u6CD5\u8BFB\u53D6\u63D2\u4EF6\u914D\u7F6E\u3002",
    advanced: "\u9AD8\u7EA7\uFF1A\u901A\u914D\u6A21\u5F0F\u89C4\u5219",
    patternCount: "\u786E\u8BA4 {confirm} \u6761 \xB7 \u8C41\u514D {exempt} \u6761",
    confirmPatternsLabel: "\u9700\u8981\u786E\u8BA4\u7684\u5DE5\u5177\u6A21\u5F0F\uFF08\u6BCF\u884C\u4E00\u4E2A\uFF09",
    confirmPatternsHint: "\u652F\u6301 * \u548C ?\u3002\u754C\u9762\u663E\u793A\u7684\u5355\u4E0B\u5212\u7EBF\u540D\u79F0\u4E0E\u771F\u5B9E\u53CC\u4E0B\u5212\u7EBF\u540D\u79F0\u5747\u53EF\u5339\u914D\uFF0C\u4F8B\u5982 mcp_demo_* \u6216 mcp__demo__*\u3002\u5355\u9879\u8BBE\u7F6E\u4F18\u5148\u3002",
    exemptPatternsLabel: "\u514D\u786E\u8BA4\u7684\u5DE5\u5177\u6A21\u5F0F\uFF08\u6BCF\u884C\u4E00\u4E2A\uFF09",
    exemptPatternsHint: "\u53EF\u4F7F\u7528\u754C\u9762\u663E\u793A\u7684\u5355\u4E0B\u5212\u7EBF\u540D\u79F0\u6216\u771F\u5B9E\u53CC\u4E0B\u5212\u7EBF\u540D\u79F0\uFF1B\u8C41\u514D\u4F18\u5148\u4E8E\u786E\u8BA4\u6A21\u5F0F\uFF0C\u4EC5\u5BF9\u4FE1\u4EFB\u7684\u5DE5\u5177\u4F7F\u7528\u3002"
  };
  var en = {
    settingsNav: "MCP tool approvals",
    summary: "See which MCP servers are online, then configure how tools from the selected server ask before running.",
    intro: "Review MCP server status first, then select one server to review and configure its tools. By default every MCP tool asks before running. Per-tool settings take precedence over the advanced pattern rules and apply after you save.",
    loading: "Loading\u2026",
    serversHeading: "MCP servers",
    serversLoading: "Loading MCP server status\u2026",
    serversSummary: "{servers} MCP servers \xB7 {online} online",
    selectedTag: "Selected",
    sourceTools: "Discovered from tools",
    statusConnected: "Online",
    statusConnecting: "Connecting",
    statusReconnecting: "Offline",
    statusWaitingCredentials: "Waiting for credentials",
    statusWaitingAuthorization: "Waiting for authorization",
    statusDisabled: "Disabled",
    statusFailed: "Offline (error)",
    statusClosed: "Offline",
    statusUnreachable: "Offline (no response)",
    statusUnknown: "Status unknown",
    serverToolsCount: "{count} tools",
    selectServerLabel: "Select MCP server {name}",
    toolsHeading: "MCP tools",
    toolsForServer: "{server} \xB7 {count} tools",
    searchPlaceholder: "Search tool names or descriptions",
    searchLabel: "Search MCP tools",
    clear: "Clear",
    refresh: "Refresh",
    loadingTools: "Loading current MCP tools\u2026",
    loadError: "Could not load MCP servers and tools. Make sure the plugin Host side is running, then retry.",
    retry: "Retry",
    emptyServers: "No MCP servers are configured. Configure and enable an MCP server, then refresh.",
    noTools: "This MCP server currently offers no tools.",
    hintConnecting: "This MCP server is connecting. Its tools will appear automatically once it connects.",
    hintReconnecting: "This MCP server is offline. Select Refresh to reconnect after it recovers.",
    hintWaitingCredentials: "This MCP server is waiting for credentials. Its tools will appear automatically after they are configured.",
    hintWaitingAuthorization: "This MCP server is waiting for authorization. Its tools will appear automatically after it is authorized.",
    hintDisabled: "This MCP server is disabled. Enable and connect it to view its tools.",
    hintFailed: "This MCP server is offline after a connection error. Select Refresh after it recovers to reconnect.",
    hintClosed: "This MCP server is offline. Select Refresh to reconnect.",
    hintUnreachable: "The MCP endpoint did not respond to the health check, so its tools are temporarily hidden. They will reappear when the endpoint responds again.",
    hintUnknown: "The online status of this MCP server could not be determined, and it currently has no tools to show.",
    noMatches: "No tools from the selected server match the current search and filter.",
    filterAll: "All",
    filterAsk: "Ask first",
    filterAllow: "Run directly",
    ask: "Ask first",
    allow: "Run directly",
    custom: "Custom",
    resetTool: "Use rule",
    resetToolLabel: "Clear the per-tool setting for {name}",
    resetAll: "Clear all per-tool settings ({count})",
    countAll: "This server has {tools} tools: {ask} ask first, {allow} run directly.",
    countFiltered: "Showing {visible} of {tools} tools; across this server, {ask} ask first and {allow} run directly in total.",
    toggleLabel: "Change whether {name} asks before running",
    switchTitle: "On: ask before running; off: run directly",
    unsaved: "Unsaved changes",
    saved: "Saved",
    saveFailed: "Save failed; the configuration was not changed. Try again.",
    save: "Save",
    saving: "Saving\u2026",
    discard: "Discard",
    readOnly: "This configuration is read-only.",
    unavailable: "This plugin configuration is unavailable.",
    advanced: "Advanced: pattern rules",
    patternCount: "{confirm} confirm \xB7 {exempt} exempt",
    confirmPatternsLabel: "Tool patterns that require approval (one per line)",
    confirmPatternsHint: "Supports * and ?. Both the single-underscore names shown here and real double-underscore names match, for example mcp_demo_* or mcp__demo__*. Per-tool settings take precedence.",
    exemptPatternsLabel: "Tool patterns exempt from approval (one per line)",
    exemptPatternsHint: "Accepts both the displayed single-underscore names and real double-underscore names. Exemptions win over confirm patterns; use only for trusted tools."
  };

  // shared/mcp-matching.js
  var MCP_TOOL_PREFIX = "mcp__";
  function globMatch(pattern, value) {
    let p = 0;
    let v = 0;
    let star = -1;
    let starValue = 0;
    while (v < value.length) {
      if (p < pattern.length && (pattern[p] === "?" || pattern[p] === value[v])) {
        p++;
        v++;
      } else if (p < pattern.length && pattern[p] === "*") {
        star = p++;
        starValue = v;
      } else if (star !== -1) {
        p = star + 1;
        v = ++starValue;
      } else {
        return false;
      }
    }
    while (p < pattern.length && pattern[p] === "*") p++;
    return p === pattern.length;
  }
  function serverNameForTool(name, serverNames = []) {
    if (typeof name !== "string" || !name.startsWith(MCP_TOOL_PREFIX)) return null;
    let matched = null;
    for (const server of serverNames) {
      if (typeof server !== "string" || server === "") continue;
      if (name.startsWith(`${MCP_TOOL_PREFIX}${server}__`) && (matched === null || server.length > matched.length)) {
        matched = server;
      }
    }
    if (matched !== null) return matched;
    const rest = name.slice(MCP_TOOL_PREFIX.length);
    const separator = rest.indexOf("__");
    if (separator > 0) return rest.slice(0, separator);
    return rest === "" ? null : rest;
  }
  function toolAlias(name, serverNames = []) {
    if (typeof name !== "string" || !name.startsWith(MCP_TOOL_PREFIX)) return name;
    const server = serverNameForTool(name, serverNames);
    if (server !== null) {
      const prefix = `${MCP_TOOL_PREFIX}${server}__`;
      if (name.startsWith(prefix)) return `mcp_${server}_${name.slice(prefix.length)}`;
    }
    return `mcp_${name.slice(MCP_TOOL_PREFIX.length)}`;
  }
  function patternMode(name, confirmPatterns, exemptPatterns, alias = name) {
    const names = alias !== name ? [name, alias] : [name];
    const matches = (patterns) => patterns.some((pattern) => names.some((candidate) => globMatch(pattern, candidate)));
    if (!matches(confirmPatterns)) return "allow";
    return matches(exemptPatterns) ? "allow" : "ask";
  }
  function overrideMode(overrides, name, alias = name) {
    const exact = overrides.get(name);
    if (exact !== void 0) return exact;
    return alias !== name ? overrides.get(alias) : void 0;
  }

  // src/client/matching.js
  function toolDisplayName(name, server) {
    if (typeof name !== "string") return "";
    return toolAlias(name, typeof server === "string" && server !== "" ? [server] : []);
  }

  // src/client/catalog.js
  function normalizeServerState(state) {
    return typeof state === "string" && Object.prototype.hasOwnProperty.call(SERVER_STATE_META, state) ? state : "unknown";
  }
  function serverMeta(state) {
    return SERVER_STATE_META[normalizeServerState(state)];
  }
  function serverEmptyHint(state) {
    return SERVER_EMPTY_HINT[normalizeServerState(state)];
  }
  function normalizeStrings(value) {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item === "string" && item.length > 0);
  }
  function normalizeOverrides(value) {
    if (!Array.isArray(value)) return [];
    const map = /* @__PURE__ */ new Map();
    for (const entry of value) {
      if (entry && typeof entry.name === "string" && entry.name !== "" && (entry.mode === "ask" || entry.mode === "allow")) {
        map.set(entry.name, entry.mode);
      }
    }
    return [...map.entries()].map(([name, mode]) => ({ name, mode })).sort((left, right) => left.name.localeCompare(right.name));
  }
  function normalizeTools(value, knownServerNames = []) {
    if (!Array.isArray(value)) return [];
    const found = /* @__PURE__ */ new Map();
    for (const entry of value) {
      if (entry && typeof entry.name === "string" && entry.name.startsWith("mcp__")) {
        const explicit = typeof entry.server === "string" && entry.server !== "" ? entry.server : null;
        found.set(entry.name, {
          name: entry.name,
          description: typeof entry.description === "string" ? entry.description : "",
          server: explicit || serverNameForTool(entry.name, knownServerNames)
        });
      }
    }
    return [...found.values()].sort((left, right) => left.name.localeCompare(right.name));
  }
  function normalizeServers(value) {
    if (!Array.isArray(value)) return [];
    const found = /* @__PURE__ */ new Map();
    for (const entry of value) {
      if (entry && typeof entry.name === "string" && entry.name !== "" && !found.has(entry.name)) {
        found.set(entry.name, {
          name: entry.name,
          state: normalizeServerState(entry.state),
          source: entry.source === "managed" ? "managed" : "tools"
        });
      }
    }
    return [...found.values()];
  }
  function normalizeCatalog(body) {
    const servers = normalizeServers(body && body.servers);
    const known = new Set(servers.map((server) => server.name));
    const tools = normalizeTools(body && body.tools, servers.map((server) => server.name));
    for (const tool of tools) {
      const server = tool.server || serverNameForTool(tool.name, known) || "unknown";
      tool.server = server;
      tool.displayName = toolDisplayName(tool.name, server);
      if (!known.has(server)) {
        known.add(server);
        servers.push({ name: server, state: "connected", source: "tools" });
      }
    }
    return { servers, tools };
  }
  function catalogSignature(catalog) {
    return JSON.stringify({
      servers: catalog.servers.map((server) => [server.name, server.state, server.source]),
      tools: catalog.tools.map((tool) => [tool.name, tool.server, tool.description])
    });
  }
  function chooseDefaultServer(servers, current) {
    if (typeof current === "string" && servers.some((server) => server.name === current)) return current;
    const online = servers.find((server) => server.state === "connected");
    return online ? online.name : servers.length > 0 ? servers[0].name : null;
  }
  function toolsForConnectedServer(tools, server) {
    if (!server || server.state !== "connected") return [];
    return tools.filter((tool) => tool.server === server.name);
  }
  function parsePatterns(text) {
    const result = [];
    const seen = /* @__PURE__ */ new Set();
    for (const line of String(text).split(/\r?\n/)) {
      const pattern = line.trim();
      if (pattern !== "" && !seen.has(pattern)) {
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
    return JSON.stringify(overrides.map((entry) => [entry.name, entry.mode]));
  }
  function makeDraft(saved) {
    return {
      confirmText: saved.confirmPatterns.join("\n"),
      exemptText: saved.exemptPatterns.join("\n"),
      toolOverrides: saved.toolOverrides.map((entry) => ({ ...entry }))
    };
  }
  function buildToolRows(items, confirmPatterns, exemptPatterns, overrideMap) {
    return items.map((tool) => {
      const displayName = tool.displayName || toolDisplayName(tool.name, tool.server);
      const baseMode = patternMode(tool.name, confirmPatterns, exemptPatterns, displayName);
      const override = overrideMode(overrideMap, tool.name, displayName);
      return {
        name: tool.name,
        displayName,
        description: tool.description,
        server: tool.server,
        mode: override === void 0 ? baseMode : override,
        overridden: override !== void 0
      };
    });
  }
  function filterToolRows(rows, query, filter) {
    const normalizedQuery = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "ask" && row.mode !== "ask") return false;
      if (filter === "allow" && row.mode !== "allow") return false;
      if (normalizedQuery === "") return true;
      return row.name.toLowerCase().includes(normalizedQuery) || row.displayName.toLowerCase().includes(normalizedQuery) || row.description.toLowerCase().includes(normalizedQuery);
    });
  }

  // src/client/use-catalog.js
  var INITIAL_CATALOG = { status: "loading", items: [], servers: [] };
  function useCatalog(view) {
    const [catalogState, setCatalogState] = useState(INITIAL_CATALOG);
    const [selectedServer, setSelectedServer] = useState(null);
    const [loadRequest, setLoadRequest] = useState({ id: 0, method: "GET" });
    const refreshButtonRef = useRef(null);
    const pendingFocusRef = useRef(false);
    const pollSignatureRef = useRef("");
    useEffect(() => {
      if (view !== "page" && view !== "settings") return void 0;
      let cancelled = false;
      const controller = new AbortController();
      setCatalogState(INITIAL_CATALOG);
      const refresh = loadRequest.method === "POST";
      fetchJson(refresh ? CATALOG_REFRESH_URL : TOOLS_URL, {
        method: loadRequest.method,
        signal: controller.signal
      }).then((body) => {
        if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error("invalid catalog response");
        const catalog = normalizeCatalog(body);
        if (!cancelled) {
          pollSignatureRef.current = catalogSignature(catalog);
          setCatalogState({ status: "ready", items: catalog.tools, servers: catalog.servers });
          setSelectedServer((previous) => chooseDefaultServer(catalog.servers, previous));
        }
      }).catch((error) => {
        if (!cancelled && (!error || error.name !== "AbortError")) {
          setCatalogState({ status: "error", items: [], servers: [] });
        }
      });
      return () => {
        cancelled = true;
        controller.abort();
      };
    }, [view, loadRequest]);
    useEffect(() => {
      if (!pendingFocusRef.current) return;
      pendingFocusRef.current = false;
      if (refreshButtonRef.current && typeof refreshButtonRef.current.focus === "function") {
        refreshButtonRef.current.focus();
      }
    }, [catalogState.status]);
    useEffect(() => {
      if (view !== "page" && view !== "settings" || catalogState.status !== "ready") return void 0;
      let cancelled = false;
      let inFlight = false;
      const controller = new AbortController();
      const poll = () => {
        if (cancelled || inFlight) return;
        if (isPageHidden()) return;
        inFlight = true;
        fetchJson(TOOLS_URL, { method: "GET", signal: controller.signal }).then((body) => {
          if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error("invalid catalog response");
          return normalizeCatalog(body);
        }).then((catalog) => {
          if (cancelled) return;
          const signature = catalogSignature(catalog);
          if (signature === pollSignatureRef.current) return;
          pollSignatureRef.current = signature;
          setCatalogState({ status: "ready", items: catalog.tools, servers: catalog.servers });
          setSelectedServer((previous) => chooseDefaultServer(catalog.servers, previous));
        }).catch(() => {
        }).finally(() => {
          inFlight = false;
        });
      };
      const timer = setInterval(poll, STATUS_POLL_MS);
      const stopVisibility = onVisibilityChange(() => {
        if (!cancelled) poll();
      });
      return () => {
        cancelled = true;
        clearInterval(timer);
        stopVisibility();
        controller.abort();
      };
    }, [view, catalogState.status]);
    const requestCatalog = useCallback((method) => {
      pendingFocusRef.current = true;
      setLoadRequest((previous) => ({ id: previous.id + 1, method }));
    }, []);
    const retryCatalog = useCallback(() => requestCatalog("GET"), [requestCatalog]);
    const refreshCatalog = useCallback(() => requestCatalog("POST"), [requestCatalog]);
    const selectedServerInfo = catalogState.servers.find((server) => server.name === selectedServer) || null;
    return {
      catalogState,
      selectedServer,
      selectedServerInfo,
      setSelectedServer,
      refreshButtonRef,
      refreshing: catalogState.status === "loading",
      refreshCatalog,
      retryCatalog
    };
  }

  // src/client/use-config-draft.js
  function useConfigDraft(form) {
    const { status, ready, writable, revisionNumber, values } = readFormFields(form);
    const [draft, setDraft] = useState(null);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const saved = useMemo(() => ({
      confirmPatterns: normalizeStrings(values.confirmPatterns),
      exemptPatterns: normalizeStrings(values.exemptPatterns),
      toolOverrides: normalizeOverrides(values.toolOverrides)
    }), [values]);
    const savedSignature = useMemo(() => ({
      confirmPatterns: JSON.stringify(saved.confirmPatterns),
      exemptPatterns: JSON.stringify(saved.exemptPatterns),
      toolOverrides: overrideSignature(saved.toolOverrides)
    }), [saved]);
    useEffect(() => {
      setDraft(null);
    }, [revisionNumber]);
    const working = draft || makeDraft(saved);
    const confirmPatterns = useMemo(() => parsePatterns(working.confirmText), [working.confirmText]);
    const exemptPatterns = useMemo(() => parsePatterns(working.exemptText), [working.exemptText]);
    const overrideMap = useMemo(
      () => new Map(working.toolOverrides.map((entry) => [entry.name, entry.mode])),
      [working.toolOverrides]
    );
    const dirty = !sameStrings(confirmPatterns, saved.confirmPatterns) || !sameStrings(exemptPatterns, saved.exemptPatterns) || overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides;
    const canEdit = writable && !saving;
    const clearMessage = useCallback(() => setMessage(null), []);
    const changePattern = useCallback((field, text) => {
      setDraft((previous) => {
        const next = previous || makeDraft(saved);
        return { ...next, [field]: text };
      });
      clearMessage();
    }, [saved, clearMessage]);
    const toggleTool = useCallback((name, alias) => {
      setDraft((previous) => {
        const current = previous || makeDraft(saved);
        const baseMode = patternMode(
          name,
          parsePatterns(current.confirmText),
          parsePatterns(current.exemptText),
          alias
        );
        const existing = current.toolOverrides.find((entry) => entry.name === name) || current.toolOverrides.find((entry) => entry.name === alias);
        const currentMode = existing ? existing.mode : baseMode;
        const nextMode = currentMode === "ask" ? "allow" : "ask";
        const overrides = current.toolOverrides.filter((entry) => entry.name !== name && entry.name !== alias);
        if (nextMode !== baseMode) overrides.push({ name, mode: nextMode });
        overrides.sort((left, right) => left.name.localeCompare(right.name));
        return { ...current, toolOverrides: overrides };
      });
      clearMessage();
    }, [saved, clearMessage]);
    const resetTool = useCallback((name, alias) => {
      setDraft((previous) => {
        const current = previous || makeDraft(saved);
        return {
          ...current,
          toolOverrides: current.toolOverrides.filter((entry) => entry.name !== name && entry.name !== alias)
        };
      });
      clearMessage();
    }, [saved, clearMessage]);
    const resetAllTools = useCallback(() => {
      setDraft((previous) => ({ ...previous || makeDraft(saved), toolOverrides: [] }));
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
        ops.push({ op: "set", path: ["confirmPatterns"], value: nextConfirm });
      }
      if (!sameStrings(nextExempt, saved.exemptPatterns)) {
        ops.push({ op: "set", path: ["exemptPatterns"], value: nextExempt });
      }
      if (overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides) {
        ops.push({ op: "set", path: ["toolOverrides"], value: working.toolOverrides });
      }
      if (ops.length === 0) {
        setDraft(null);
        return;
      }
      setSaving(true);
      setMessage(null);
      try {
        const accepted = await submitForm(form, ops, revisionNumber);
        if (accepted) {
          setDraft(null);
          setMessage("saved");
        } else {
          setMessage("saveFailed");
        }
      } catch {
        setMessage("saveFailed");
      } finally {
        setSaving(false);
      }
    }, [ready, writable, saving, dirty, form, working, saved, savedSignature, revisionNumber]);
    return {
      status,
      writable,
      saving,
      message,
      working,
      confirmPatterns,
      exemptPatterns,
      overrideMap,
      dirty,
      canEdit,
      changePattern,
      toggleTool,
      resetTool,
      resetAllTools,
      discard,
      save
    };
  }

  // src/client/styles.js
  function toneColor(tone) {
    if (tone === "success") return "var(--dsw-alias-state-success-primary)";
    if (tone === "warn") return "var(--dsw-alias-state-warn-primary)";
    if (tone === "error") return "var(--dsw-alias-state-error-primary)";
    return "var(--dsw-alias-label-secondary)";
  }
  function toneDot(tone) {
    if (tone === "success") return "var(--dsw-alias-state-success-primary)";
    if (tone === "warn") return "var(--dsw-alias-state-warn-primary)";
    if (tone === "error") return "var(--dsw-alias-state-error-primary)";
    return "var(--dsw-alias-state-idle-primary)";
  }
  function createStyles() {
    const divider = "1px solid var(--dsw-alias-border-l2)";
    const controlBorder = "1px solid var(--dsw-alias-border-l3)";
    const panelBorder = "1px solid var(--dsw-alias-border-l4)";
    const moduleSurface = "var(--dsw-alias-bg-module-platform)";
    const brandTint = "color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, var(--dsw-alias-bg-layer-1))";
    return {
      root: {
        display: "flex",
        flexDirection: "column",
        gap: "18px",
        minWidth: 0,
        color: "var(--dsw-alias-label-primary)",
        fontSize: "13px",
        lineHeight: 1.5
      },
      intro: {
        margin: 0,
        color: "var(--dsw-alias-label-secondary)",
        fontSize: "13px",
        lineHeight: 1.55
      },
      settingsHeader: {
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        minWidth: 0
      },
      settingsTitle: {
        margin: 0,
        fontSize: "16px",
        lineHeight: "24px",
        fontWeight: 500,
        color: "var(--dsw-alias-label-primary)"
      },
      section: { display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 },
      sectionHeader: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minWidth: 0 },
      heading: {
        margin: 0,
        fontSize: "13px",
        fontWeight: 600,
        color: "var(--dsw-alias-label-primary)"
      },
      sectionMeta: {
        marginLeft: "auto",
        fontSize: "12px",
        color: "var(--dsw-alias-label-secondary)",
        fontVariantNumeric: "tabular-nums"
      },
      panel: {
        border: panelBorder,
        borderRadius: "14px",
        overflow: "hidden",
        background: "var(--dsw-alias-bg-layer-1)",
        boxShadow: "var(--dsw-shadow-lv2)"
      },
      serverGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: "12px",
        padding: "14px",
        background: moduleSurface
      },
      serverButton: (selected) => ({
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        alignItems: "stretch",
        minWidth: 0,
        padding: "12px 14px",
        textAlign: "left",
        font: "inherit",
        color: "var(--dsw-alias-label-primary)",
        cursor: "pointer",
        borderRadius: "12px",
        border: selected ? "1px solid var(--dsw-alias-brand-primary)" : controlBorder,
        background: selected ? brandTint : "var(--dsw-alias-bg-base)",
        boxShadow: selected ? "0 0 0 1px var(--dsw-alias-brand-primary), var(--dsw-shadow-lv1)" : "var(--dsw-shadow-lv1)",
        transition: "border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease"
      }),
      serverTop: { display: "flex", alignItems: "center", gap: "8px", minWidth: 0 },
      serverDot: (tone) => ({
        width: "8px",
        height: "8px",
        borderRadius: "50%",
        flexShrink: 0,
        background: toneDot(tone),
        boxShadow: `0 0 0 3px color-mix(in srgb, ${toneColor(tone)} 16%, transparent)`
      }),
      serverName: {
        minWidth: 0,
        fontFamily: MONO,
        fontSize: "13px",
        fontWeight: 600,
        overflowWrap: "anywhere"
      },
      selectedBadge: {
        marginLeft: "auto",
        flexShrink: 0,
        padding: "0 8px",
        borderRadius: "999px",
        border: "1px solid var(--dsw-alias-brand-primary)",
        background: brandTint,
        color: "var(--dsw-alias-brand-primary)",
        fontSize: "11px",
        lineHeight: "20px",
        fontWeight: 600
      },
      serverMetaRow: {
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flexWrap: "wrap",
        paddingLeft: "16px",
        fontSize: "12px"
      },
      serverStatus: (tone) => ({ fontWeight: 500, color: toneColor(tone) }),
      serverTools: { color: "var(--dsw-alias-label-secondary)", fontVariantNumeric: "tabular-nums" },
      serverSource: { color: "var(--dsw-alias-label-secondary)", fontSize: "11px" },
      toolbar: {
        display: "flex",
        gap: "8px",
        alignItems: "center",
        flexWrap: "wrap",
        padding: "12px 14px",
        borderBottom: divider,
        background: moduleSurface
      },
      searchBox: {
        display: "flex",
        gap: "6px",
        alignItems: "center",
        flex: "1 1 240px",
        minWidth: "180px"
      },
      search: {
        flex: "1 1 auto",
        minWidth: 0,
        height: "32px",
        boxSizing: "border-box",
        padding: "0 10px",
        border: controlBorder,
        borderRadius: "9px",
        background: "var(--dsw-alias-bg-base)",
        color: "var(--dsw-alias-label-primary)",
        font: "inherit",
        fontSize: "13px",
        boxShadow: "inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)"
      },
      filters: { display: "flex", gap: "4px", flexWrap: "wrap" },
      filter: (active) => ({
        height: "30px",
        padding: "0 10px",
        border: active ? "1px solid var(--dsw-alias-brand-primary)" : controlBorder,
        borderRadius: "8px",
        background: active ? brandTint : "var(--dsw-alias-bg-base)",
        color: active ? "var(--dsw-alias-label-primary)" : "var(--dsw-alias-label-secondary)",
        font: "inherit",
        fontSize: "12px",
        fontWeight: active ? 600 : 400,
        cursor: "pointer"
      }),
      button: (primary, disabled) => ({
        height: "32px",
        padding: "0 12px",
        borderRadius: "9px",
        font: "inherit",
        fontSize: "13px",
        border: primary ? "1px solid var(--dsw-alias-brand-primary)" : controlBorder,
        background: primary ? brandTint : "var(--dsw-alias-bg-base)",
        color: primary ? "var(--dsw-alias-brand-primary)" : "var(--dsw-alias-label-primary)",
        fontWeight: primary ? 600 : 400,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.5 : 1,
        boxShadow: disabled ? "none" : "var(--dsw-shadow-lv1)"
      }),
      count: {
        margin: 0,
        padding: "10px 14px",
        color: "var(--dsw-alias-label-secondary)",
        fontSize: "12px",
        borderBottom: divider
      },
      list: { maxHeight: "520px", overflowY: "auto" },
      row: (first) => ({
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "12px 14px",
        borderTop: first ? "none" : divider
      }),
      rowMain: { flex: "1 1 220px", minWidth: 0 },
      nameLine: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" },
      name: {
        fontFamily: MONO,
        fontSize: "12px",
        overflowWrap: "anywhere",
        color: "var(--dsw-alias-label-primary)"
      },
      badge: {
        padding: "0 6px",
        borderRadius: "999px",
        fontSize: "11px",
        lineHeight: "18px",
        border: divider,
        background: moduleSurface,
        color: "var(--dsw-alias-label-secondary)"
      },
      description: {
        margin: "2px 0 0",
        color: "var(--dsw-alias-label-secondary)",
        fontSize: "12px",
        lineHeight: 1.45,
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        overflowWrap: "anywhere"
      },
      rowActions: { display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, flexWrap: "wrap" },
      linkButton: {
        padding: 0,
        border: 0,
        background: "none",
        font: "inherit",
        fontSize: "12px",
        color: "var(--dsw-alias-brand-primary)",
        cursor: "pointer"
      },
      clearButton: {
        height: "32px",
        padding: "0 6px",
        border: 0,
        background: "none",
        color: "var(--dsw-alias-brand-primary)",
        font: "inherit",
        fontSize: "12px",
        cursor: "pointer",
        flexShrink: 0
      },
      stateLabel: (ask) => ({
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        fontSize: "12px",
        color: ask ? "var(--dsw-alias-label-primary)" : "var(--dsw-alias-label-secondary)"
      }),
      switchTrack: (ask, disabled) => ({
        boxSizing: "border-box",
        width: "36px",
        height: "20px",
        padding: "2px",
        border: "1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent)",
        borderRadius: "999px",
        display: "inline-flex",
        alignItems: "center",
        background: ask ? "var(--dsw-alias-brand-primary)" : "var(--dsw-alias-label-secondary)",
        cursor: disabled ? "default" : "pointer",
        flexShrink: 0,
        opacity: disabled ? 0.5 : 1,
        boxShadow: "inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent)"
      }),
      switchThumb: (ask) => ({
        display: "block",
        width: "16px",
        height: "16px",
        borderRadius: "50%",
        background: "var(--dsw-alias-bg-base)",
        transition: "transform 120ms ease",
        transform: ask ? "translateX(16px)" : "translateX(0)",
        boxShadow: "0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 24%, transparent)"
      }),
      dot: (ask) => ({
        width: "6px",
        height: "6px",
        borderRadius: "50%",
        flexShrink: 0,
        background: ask ? "var(--dsw-alias-state-warn-primary)" : "var(--dsw-alias-state-success-primary)"
      }),
      state: {
        padding: "22px 12px",
        textAlign: "center",
        color: "var(--dsw-alias-label-secondary)",
        fontSize: "13px"
      },
      serverState: {
        padding: "14px 12px",
        textAlign: "center",
        color: "var(--dsw-alias-label-secondary)",
        fontSize: "12px"
      },
      stateStack: { display: "flex", flexDirection: "column", gap: "10px", alignItems: "center" },
      actionBar: {
        position: "sticky",
        top: 0,
        zIndex: 2,
        display: "flex",
        gap: "8px",
        alignItems: "center",
        flexWrap: "wrap",
        padding: "10px 12px",
        border: panelBorder,
        borderRadius: "12px",
        background: moduleSurface,
        boxShadow: "var(--dsw-shadow-lv1)"
      },
      status: (error) => ({
        fontSize: "12px",
        color: error ? "var(--dsw-alias-state-error-primary)" : "var(--dsw-alias-label-secondary)",
        minHeight: "18px"
      }),
      spacer: { flex: 1 },
      details: {
        border: panelBorder,
        borderRadius: "12px",
        padding: "12px 14px",
        background: "var(--dsw-alias-bg-layer-1)",
        boxShadow: "var(--dsw-shadow-lv1)"
      },
      summary: { cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "var(--dsw-alias-label-primary)" },
      field: { display: "flex", flexDirection: "column", gap: "4px", marginTop: "10px" },
      fieldLabel: { fontSize: "12px", color: "var(--dsw-alias-label-primary)" },
      hint: { margin: "0 0 2px", fontSize: "12px", color: "var(--dsw-alias-label-secondary)" },
      textarea: {
        boxSizing: "border-box",
        width: "100%",
        padding: "8px 10px",
        resize: "vertical",
        border: controlBorder,
        borderRadius: "9px",
        background: "var(--dsw-alias-bg-base)",
        color: "var(--dsw-alias-label-primary)",
        fontFamily: MONO,
        fontSize: "12px",
        lineHeight: 1.5,
        boxShadow: "inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)"
      }
    };
  }
  var styles = createStyles();

  // src/client/action-bar.js
  function renderActionBar({
    t,
    canEdit,
    overrideCount,
    resetAllTools,
    statusError,
    statusText,
    dirty,
    discard,
    saving,
    save
  }) {
    const canReset = canEdit && overrideCount > 0;
    return h(
      "div",
      { style: styles.actionBar },
      h("button", {
        type: "button",
        style: styles.button(false, !canReset),
        disabled: !canReset,
        onClick: resetAllTools
      }, t("resetAll", { count: overrideCount })),
      h("span", { style: styles.spacer }),
      h("span", { style: styles.status(statusError), role: "status" }, statusText),
      h("button", {
        type: "button",
        style: styles.button(false, !canEdit || !dirty),
        disabled: !canEdit || !dirty,
        onClick: discard
      }, t("discard")),
      h("button", {
        type: "button",
        style: styles.button(true, !canEdit || !dirty || saving),
        disabled: !canEdit || !dirty || saving,
        onClick: () => {
          void save();
        }
      }, saving ? t("saving") : t("save"))
    );
  }

  // src/client/server-section.js
  function renderServerSection({
    t,
    catalogState,
    selectedServerInfo,
    serverToolCounts,
    onlineCount,
    saving,
    refreshingCatalog,
    refreshCatalog,
    retryCatalog,
    refreshButtonRef,
    setSelectedServer
  }) {
    let serversBody;
    if (catalogState.status === "loading") {
      serversBody = h("div", { style: styles.serverState, role: "status" }, t("serversLoading"));
    } else if (catalogState.status === "error") {
      serversBody = h(
        "div",
        { style: styles.state },
        h(
          "div",
          { style: styles.stateStack, role: "alert" },
          h("span", null, t("loadError")),
          h("button", {
            type: "button",
            style: styles.button(false, false),
            onClick: retryCatalog
          }, t("retry"))
        )
      );
    } else if (catalogState.servers.length === 0) {
      serversBody = h("div", { style: styles.serverState, role: "status" }, t("emptyServers"));
    } else {
      serversBody = h(
        "div",
        { style: styles.serverGrid, role: "group", "aria-label": t("serversHeading") },
        ...catalogState.servers.map((server) => {
          const selected = selectedServerInfo !== null && server.name === selectedServerInfo.name;
          const meta = serverMeta(server.state);
          return h(
            "button",
            {
              key: server.name,
              type: "button",
              style: styles.serverButton(selected),
              "aria-pressed": selected,
              title: t("selectServerLabel", { name: server.name }),
              onClick: () => setSelectedServer(server.name)
            },
            h(
              "span",
              { style: styles.serverTop },
              h("span", { style: styles.serverDot(meta.tone), "aria-hidden": true }),
              h("span", { style: styles.serverName }, server.name),
              selected ? h("span", { style: styles.selectedBadge }, t("selectedTag")) : null
            ),
            h(
              "span",
              { style: styles.serverMetaRow },
              h("span", { style: styles.serverStatus(meta.tone) }, t(meta.label)),
              h(
                "span",
                { style: styles.serverTools },
                t("serverToolsCount", { count: serverToolCounts.get(server.name) || 0 })
              ),
              server.source === "tools" ? h("span", { style: styles.serverSource }, t("sourceTools")) : null
            )
          );
        })
      );
    }
    return h(
      "section",
      { style: styles.section, "aria-labelledby": SERVERS_HEADING_ID },
      h(
        "div",
        { style: styles.sectionHeader },
        h("h3", { id: SERVERS_HEADING_ID, style: styles.heading }, t("serversHeading")),
        h(
          "span",
          { style: styles.sectionMeta, role: "status", "aria-live": "polite" },
          catalogState.status === "ready" ? t("serversSummary", { servers: catalogState.servers.length, online: onlineCount }) : ""
        ),
        h("button", {
          ref: refreshButtonRef,
          type: "button",
          style: styles.button(false, saving || refreshingCatalog),
          "aria-disabled": saving || refreshingCatalog,
          onClick: () => {
            if (!saving && !refreshingCatalog) refreshCatalog();
          }
        }, t("refresh"))
      ),
      h("div", { style: styles.panel, "aria-busy": refreshingCatalog }, serversBody)
    );
  }

  // src/client/tools-section.js
  function renderToolsSection({
    t,
    catalogState,
    selectedServerInfo,
    rows,
    visibleRows,
    view,
    counts,
    canEdit,
    resetTool,
    toggleTool
  }) {
    if (catalogState.status !== "ready" || selectedServerInfo === null) return null;
    const { query, setQuery, filter, setFilter, hasActiveView } = view;
    const { ask: askCount, allow: allowCount } = counts;
    const toolbar = h(
      "div",
      { style: styles.toolbar },
      h(
        "div",
        { style: styles.searchBox },
        h("input", {
          type: "search",
          value: query,
          style: styles.search,
          "aria-label": t("searchLabel"),
          placeholder: t("searchPlaceholder"),
          onChange: (event) => setQuery(event.target.value)
        }),
        query !== "" ? h("button", {
          type: "button",
          style: styles.clearButton,
          onClick: () => setQuery("")
        }, t("clear")) : null
      ),
      h(
        "div",
        { style: styles.filters, role: "group", "aria-label": t("toolsHeading") },
        ...[["all", "filterAll"], ["ask", "filterAsk"], ["allow", "filterAllow"]].map(([key, labelKey]) => h("button", {
          key,
          type: "button",
          style: styles.filter(filter === key),
          "aria-pressed": filter === key,
          onClick: () => setFilter(key)
        }, t(labelKey)))
      )
    );
    let toolsBody;
    if (rows.length === 0) {
      toolsBody = h(
        "div",
        { style: styles.state, role: "status" },
        t(serverEmptyHint(selectedServerInfo.state))
      );
    } else if (visibleRows.length === 0) {
      toolsBody = h("div", { style: styles.state, role: "status" }, t("noMatches"));
    } else {
      toolsBody = h(
        "div",
        { style: styles.list, role: "list" },
        ...visibleRows.map((row, index) => h(
          "div",
          {
            key: row.name,
            style: styles.row(index === 0),
            role: "listitem"
          },
          h(
            "div",
            { style: styles.rowMain },
            h(
              "div",
              { style: styles.nameLine },
              h("span", { style: styles.name, title: row.name }, row.displayName),
              row.overridden ? h("span", { style: styles.badge }, t("custom")) : null
            ),
            row.description ? h("p", { style: styles.description, title: row.description }, row.description) : null
          ),
          h(
            "div",
            { style: styles.rowActions },
            row.overridden ? h("button", {
              type: "button",
              style: styles.linkButton,
              disabled: !canEdit,
              "aria-label": t("resetToolLabel", { name: row.displayName }),
              onClick: () => resetTool(row.name, row.displayName)
            }, t("resetTool")) : null,
            h(
              "span",
              { style: styles.stateLabel(row.mode === "ask") },
              h("span", { style: styles.dot(row.mode === "ask"), "aria-hidden": true }),
              h("span", null, t(row.mode === "ask" ? "ask" : "allow"))
            ),
            h(
              "button",
              {
                type: "button",
                role: "switch",
                "aria-checked": row.mode === "ask",
                "aria-label": t("toggleLabel", { name: row.displayName }),
                title: t("switchTitle"),
                style: styles.switchTrack(row.mode === "ask", !canEdit),
                disabled: !canEdit,
                onClick: () => toggleTool(row.name, row.displayName)
              },
              h("span", { style: styles.switchThumb(row.mode === "ask"), "aria-hidden": true })
            )
          )
        ))
      );
    }
    return h(
      "section",
      { style: styles.section, "aria-labelledby": TOOLS_HEADING_ID },
      h(
        "div",
        { style: styles.sectionHeader },
        h("h3", { id: TOOLS_HEADING_ID, style: styles.heading }, t("toolsHeading")),
        h(
          "span",
          { style: { ...styles.sectionMeta, fontFamily: MONO } },
          t("toolsForServer", { server: selectedServerInfo.name, count: rows.length })
        )
      ),
      h(
        "div",
        { style: styles.panel },
        toolbar,
        h("p", { style: styles.count }, hasActiveView ? t("countFiltered", {
          visible: visibleRows.length,
          tools: rows.length,
          ask: askCount,
          allow: allowCount
        }) : t("countAll", { tools: rows.length, ask: askCount, allow: allowCount })),
        toolsBody
      )
    );
  }

  // src/client/advanced-section.js
  function renderAdvancedSection({
    t,
    canEdit,
    working,
    confirmPatterns,
    exemptPatterns,
    changePattern
  }) {
    return h(
      "details",
      { style: styles.details },
      h(
        "summary",
        { style: styles.summary },
        `${t("advanced")} \xB7 ${t("patternCount", { confirm: confirmPatterns.length, exempt: exemptPatterns.length })}`
      ),
      h(
        "label",
        { style: styles.field },
        h("span", { style: styles.fieldLabel }, t("confirmPatternsLabel")),
        h("span", { style: styles.hint }, t("confirmPatternsHint")),
        h("textarea", {
          style: styles.textarea,
          rows: 3,
          spellCheck: false,
          value: working.confirmText,
          readOnly: !canEdit,
          disabled: !canEdit,
          onChange: (event) => changePattern("confirmText", event.target.value)
        })
      ),
      h(
        "label",
        { style: styles.field },
        h("span", { style: styles.fieldLabel }, t("exemptPatternsLabel")),
        h("span", { style: styles.hint }, t("exemptPatternsHint")),
        h("textarea", {
          style: styles.textarea,
          rows: 3,
          spellCheck: false,
          value: working.exemptText,
          readOnly: !canEdit,
          disabled: !canEdit,
          onChange: (event) => changePattern("exemptText", event.target.value)
        })
      )
    );
  }

  // src/client/page.js
  function ApprovalPage(props) {
    const { t, view, form } = props;
    const config = useConfigDraft(form);
    const catalog = useCatalog(view);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all");
    const allRows = useMemo(
      () => buildToolRows(catalog.catalogState.items, config.confirmPatterns, config.exemptPatterns, config.overrideMap),
      [catalog.catalogState.items, config.confirmPatterns, config.exemptPatterns, config.overrideMap]
    );
    const rows = useMemo(
      () => catalog.selectedServerInfo !== null && catalog.selectedServerInfo.state === "connected" ? allRows.filter((row) => row.server === catalog.selectedServerInfo.name) : [],
      [allRows, catalog.selectedServerInfo]
    );
    const serverToolCounts = useMemo(() => {
      const counts = /* @__PURE__ */ new Map();
      for (const server of catalog.catalogState.servers) {
        counts.set(server.name, toolsForConnectedServer(catalog.catalogState.items, server).length);
      }
      return counts;
    }, [catalog.catalogState.items, catalog.catalogState.servers]);
    const onlineCount = catalog.catalogState.servers.reduce(
      (count, server) => count + (server.state === "connected" ? 1 : 0),
      0
    );
    const askCount = rows.reduce((count, row) => count + (row.mode === "ask" ? 1 : 0), 0);
    const allowCount = rows.length - askCount;
    const visibleRows = filterToolRows(rows, query, filter);
    const hasActiveView = query.trim() !== "" || filter !== "all";
    const settingsTitle = view === "settings" ? h("h2", { style: styles.settingsTitle }, t("settingsNav")) : null;
    if (view === "summary") return t("summary");
    if (config.status === "loading") {
      return h("div", { style: styles.root }, settingsTitle, h("p", { style: styles.intro }, t("loading")));
    }
    if (config.status === "unavailable" || !form) {
      return h("div", { style: styles.root }, settingsTitle, h("p", { style: styles.intro }, t("unavailable")));
    }
    const statusText = config.message === "saved" || config.message === "saveFailed" ? t(config.message) : config.dirty ? t("unsaved") : "";
    const statusError = config.message === "saveFailed";
    const actionBar = renderActionBar({
      t,
      canEdit: config.canEdit,
      overrideCount: config.working.toolOverrides.length,
      resetAllTools: config.resetAllTools,
      statusError,
      statusText,
      dirty: config.dirty,
      discard: config.discard,
      saving: config.saving,
      save: config.save
    });
    const serverSection = renderServerSection({
      t,
      catalogState: catalog.catalogState,
      selectedServerInfo: catalog.selectedServerInfo,
      serverToolCounts,
      onlineCount,
      saving: config.saving,
      refreshingCatalog: catalog.refreshing,
      refreshCatalog: catalog.refreshCatalog,
      retryCatalog: catalog.retryCatalog,
      refreshButtonRef: catalog.refreshButtonRef,
      setSelectedServer: catalog.setSelectedServer
    });
    const toolsSection = renderToolsSection({
      t,
      catalogState: catalog.catalogState,
      selectedServerInfo: catalog.selectedServerInfo,
      rows,
      visibleRows,
      view: { query, setQuery, filter, setFilter, hasActiveView },
      counts: { ask: askCount, allow: allowCount },
      canEdit: config.canEdit,
      resetTool: config.resetTool,
      toggleTool: config.toggleTool
    });
    return h(
      "div",
      { style: styles.root },
      view === "settings" ? h("header", { style: styles.settingsHeader }, settingsTitle, h("p", { style: styles.intro }, t("intro"))) : h("p", { style: styles.intro }, t("intro")),
      actionBar,
      serverSection,
      toolsSection,
      renderAdvancedSection({
        t,
        canEdit: config.canEdit,
        working: config.working,
        confirmPatterns: config.confirmPatterns,
        exemptPatterns: config.exemptPatterns,
        changePattern: config.changePattern
      }),
      !config.writable ? h("p", { style: styles.intro, role: "status" }, t("readOnly")) : null
    );
  }
  function SettingsApprovalPage({ form: controller, ...props }) {
    const [state, setState] = useState(() => readConfigSnapshot(controller));
    useEffect(() => {
      const publish = () => setState(readConfigSnapshot(controller));
      publish();
      return subscribeConfig(controller, publish);
    }, [controller]);
    return h(ApprovalPage, { ...props, view: "settings", form: createFormView(controller, state) });
  }

  // src/client/app.js
  var plugin = {
    inject: [...CLIENT_SERVICE_NAMES],
    apply(ctx) {
      const slots = readClientService(ctx, "slots");
      const locale = readClientService(ctx, "locale");
      const configForms = readClientService(ctx, "configForms");
      if (slots === void 0 || locale === void 0) return;
      ctx.effect(() => registerLocale(locale, { zh, en }), "dsh-mcp-approval: locale");
      injectSlot(slots, SLOT_PLUGINS_ROW, () => registerSlot(slots, {
        name: SLOT_PLUGINS_ROW,
        key: SLOT_KEY,
        locale: NS
      }, ApprovalPage));
      if (!canBindLocale(locale)) return;
      const form = readConfigForm(configForms);
      if (form === void 0) return;
      const translate = localeTranslator(locale);
      injectSlot(slots, SLOT_SETTINGS_SECTION, () => registerSlot(slots, {
        name: SLOT_SETTINGS_SECTION,
        id: ENTRY_ID,
        order: 100,
        label: () => translate("settingsNav"),
        locale: NS,
        inject: () => ({ form })
      }, SettingsApprovalPage));
    }
  };

  // src/client/index.js
  defineClientModule({
    id: ENTRY_ID,
    initRuntime,
    createPlugin: () => plugin
  });
})();
