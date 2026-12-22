import { h } from './runtime.js'
import { MONO, TOOLS_HEADING_ID } from './constants.js'
import { serverEmptyHint } from './catalog.js'
import { styles } from './styles.js'

export function renderToolsSection({
  t,
  catalogState,
  selectedServerInfo,
  rows,
  visibleRows,
  view,
  counts,
  canEdit,
  resetTool,
  toggleTool,
}) {
  if (catalogState.status !== 'ready' || selectedServerInfo === null) return null
  const { query, setQuery, filter, setFilter, hasActiveView } = view
  const { ask: askCount, allow: allowCount } = counts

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
  )

  let toolsBody
  if (rows.length === 0) {
    toolsBody = h('div', { style: styles.state, role: 'status' },
      t(serverEmptyHint(selectedServerInfo.state)))
  } else if (visibleRows.length === 0) {
    toolsBody = h('div', { style: styles.state, role: 'status' }, t('noMatches'))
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
            onClick: () => resetTool(row.name, row.displayName),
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
    )
  }

  return h('section', { style: styles.section, 'aria-labelledby': TOOLS_HEADING_ID },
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
  )
}
