import { ENTRY_ID, NS, SLOT_KEY } from './constants.js'
import { en, zh } from './locales.js'
import { ApprovalPage, SettingsApprovalPage } from './page.js'
import {
  canBindLocale,
  CLIENT_SERVICE_NAMES,
  injectSlot,
  localeTranslator,
  readClientService,
  readConfigForm,
  registerLocale,
  registerSlot,
  SLOT_PLUGINS_ROW,
  SLOT_SETTINGS_SECTION,
} from './host-adapter.js'

export const plugin = {
  inject: [...CLIENT_SERVICE_NAMES],
  apply(ctx) {
    const slots = readClientService(ctx, 'slots')
    const locale = readClientService(ctx, 'locale')
    const configForms = readClientService(ctx, 'configForms')
    if (slots === undefined || locale === undefined) return
    ctx.effect(() => registerLocale(locale, { zh, en }), 'dsh-mcp-approval: locale')
    injectSlot(slots, SLOT_PLUGINS_ROW, () => registerSlot(slots, {
      name: SLOT_PLUGINS_ROW,
      key: SLOT_KEY,
      locale: NS,
    }, ApprovalPage))
    if (!canBindLocale(locale)) return
    const form = readConfigForm(configForms)
    if (form === undefined) return
    const translate = localeTranslator(locale)
    injectSlot(slots, SLOT_SETTINGS_SECTION, () => registerSlot(slots, {
      name: SLOT_SETTINGS_SECTION,
      id: ENTRY_ID,
      order: 100,
      label: () => translate('settingsNav'),
      locale: NS,
      inject: () => ({ form }),
    }, SettingsApprovalPage))
  },
}
