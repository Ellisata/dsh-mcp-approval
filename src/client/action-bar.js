import { h } from './runtime.js'
import { styles } from './styles.js'

export function renderActionBar({
  t,
  canEdit,
  overrideCount,
  resetAllTools,
  statusError,
  statusText,
  dirty,
  discard,
  saving,
  save,
}) {
  const canReset = canEdit && overrideCount > 0
  return h('div', { style: styles.actionBar },
    h('button', {
      type: 'button', style: styles.button(false, !canReset),
      disabled: !canReset,
      onClick: resetAllTools,
    }, t('resetAll', { count: overrideCount })),
    h('span', { style: styles.spacer }),
    h('span', { style: styles.status(statusError), role: 'status' }, statusText),
    h('button', {
      type: 'button', style: styles.button(false, !canEdit || !dirty), disabled: !canEdit || !dirty,
      onClick: discard,
    }, t('discard')),
    h('button', {
      type: 'button', style: styles.button(true, !canEdit || !dirty || saving),
      disabled: !canEdit || !dirty || saving, onClick: () => { void save() },
    }, saving ? t('saving') : t('save')),
  )
}
