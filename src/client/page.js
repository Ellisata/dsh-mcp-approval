import {
  h,
  useEffect,
  useMemo,
  useState,
} from './runtime.js'
import { createFormView, readConfigSnapshot, subscribeConfig } from './host-adapter.js'
import { buildToolRows, filterToolRows, toolsForConnectedServer } from './catalog.js'
import { useCatalog } from './use-catalog.js'
import { useConfigDraft } from './use-config-draft.js'
import { styles } from './styles.js'
import { renderActionBar } from './action-bar.js'
import { renderServerSection } from './server-section.js'
import { renderToolsSection } from './tools-section.js'
import { renderAdvancedSection } from './advanced-section.js'

export function ApprovalPage(props) {
  const { t, view, form } = props
  const config = useConfigDraft(form)
  const catalog = useCatalog(view)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  const allRows = useMemo(
    () => buildToolRows(catalog.catalogState.items, config.confirmPatterns, config.exemptPatterns, config.overrideMap),
    [catalog.catalogState.items, config.confirmPatterns, config.exemptPatterns, config.overrideMap],
  )
  const rows = useMemo(
    () => (catalog.selectedServerInfo !== null && catalog.selectedServerInfo.state === 'connected'
      ? allRows.filter(row => row.server === catalog.selectedServerInfo.name)
      : []),
    [allRows, catalog.selectedServerInfo],
  )
  const serverToolCounts = useMemo(() => {
    const counts = new Map()
    for (const server of catalog.catalogState.servers) {
      counts.set(server.name, toolsForConnectedServer(catalog.catalogState.items, server).length)
    }
    return counts
  }, [catalog.catalogState.items, catalog.catalogState.servers])
  const onlineCount = catalog.catalogState.servers.reduce(
    (count, server) => count + (server.state === 'connected' ? 1 : 0), 0,
  )
  const askCount = rows.reduce((count, row) => count + (row.mode === 'ask' ? 1 : 0), 0)
  const allowCount = rows.length - askCount
  const visibleRows = filterToolRows(rows, query, filter)
  const hasActiveView = query.trim() !== '' || filter !== 'all'

  const settingsTitle = view === 'settings'
    ? h('h2', { style: styles.settingsTitle }, t('settingsNav'))
    : null

  if (view === 'summary') return t('summary')

  if (config.status === 'loading') {
    return h('div', { style: styles.root }, settingsTitle, h('p', { style: styles.intro }, t('loading')))
  }
  if (config.status === 'unavailable' || !form) {
    return h('div', { style: styles.root }, settingsTitle, h('p', { style: styles.intro }, t('unavailable')))
  }

  const statusText = config.message === 'saved' || config.message === 'saveFailed'
    ? t(config.message)
    : config.dirty ? t('unsaved') : ''
  const statusError = config.message === 'saveFailed'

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
    save: config.save,
  })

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
    setSelectedServer: catalog.setSelectedServer,
  })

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
    toggleTool: config.toggleTool,
  })

  return h('div', { style: styles.root },
    view === 'settings'
      ? h('header', { style: styles.settingsHeader }, settingsTitle, h('p', { style: styles.intro }, t('intro')))
      : h('p', { style: styles.intro }, t('intro')),
    actionBar,
    serverSection,
    toolsSection,
    renderAdvancedSection({
      t,
      canEdit: config.canEdit,
      working: config.working,
      confirmPatterns: config.confirmPatterns,
      exemptPatterns: config.exemptPatterns,
      changePattern: config.changePattern,
    }),
    !config.writable ? h('p', { style: styles.intro, role: 'status' }, t('readOnly')) : null,
  )
}

export function SettingsApprovalPage({ form: controller, ...props }) {
  const [state, setState] = useState(() => readConfigSnapshot(controller))
  useEffect(() => {
    const publish = () => setState(readConfigSnapshot(controller))
    publish()
    return subscribeConfig(controller, publish)
  }, [controller])
  return h(ApprovalPage, { ...props, view: 'settings', form: createFormView(controller, state) })
}
