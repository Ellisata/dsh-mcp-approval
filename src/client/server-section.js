import { h } from './runtime.js'
import { SERVERS_HEADING_ID } from './constants.js'
import { serverMeta } from './catalog.js'
import { styles } from './styles.js'

export function renderServerSection({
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
  setSelectedServer,
}) {
  let serversBody
  if (catalogState.status === 'loading') {
    serversBody = h('div', { style: styles.serverState, role: 'status' }, t('serversLoading'))
  } else if (catalogState.status === 'error') {
    serversBody = h('div', { style: styles.state },
      h('div', { style: styles.stateStack, role: 'alert' },
        h('span', null, t('loadError')),
        h('button', {
          type: 'button', style: styles.button(false, false),
          onClick: retryCatalog,
        }, t('retry')),
      ),
    )
  } else if (catalogState.servers.length === 0) {
    serversBody = h('div', { style: styles.serverState, role: 'status' }, t('emptyServers'))
  } else {
    serversBody = h('div', { style: styles.serverGrid, role: 'group', 'aria-label': t('serversHeading') },
      ...catalogState.servers.map(server => {
        const selected = selectedServerInfo !== null && server.name === selectedServerInfo.name
        const meta = serverMeta(server.state)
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
        )
      }),
    )
  }

  return h('section', { style: styles.section, 'aria-labelledby': SERVERS_HEADING_ID },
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
          if (!saving && !refreshingCatalog) refreshCatalog()
        },
      }, t('refresh')),
    ),
    h('div', { style: styles.panel, 'aria-busy': refreshingCatalog }, serversBody),
  )
}
