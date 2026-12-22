import { h } from './runtime.js'
import { styles } from './styles.js'

export function renderAdvancedSection({
  t,
  canEdit,
  working,
  confirmPatterns,
  exemptPatterns,
  changePattern,
}) {
  return h('details', { style: styles.details },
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
  )
}
