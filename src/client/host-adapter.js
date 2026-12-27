/**
 * Adapter for DSH web client host internals.
 *
 * Everything this plugin assumes about the DSH client beyond its own code lives
 * here. Each contract below was observed on DSH ^0.3.0-rc.4 and re-verified on
 * DSH 0.4.0-rc.1 (where the Plugins page was reworked but `plugins.row.config`,
 * `settings.section` and the `configForms` controller keep their contract), and
 * may change in a future release; if it does, adjust this file instead of the
 * plugin logic.
 *
 * Contracts wrapped here:
 * - Module loading: `window.__ModuleLoader__.load({ id, factory(require) })`
 *   where `require('react')` provides React hooks for runtime.js.
 * - Services read through `ctx.get(...)` on the effect scope: `slots`,
 *   `locale`, and the optional `configForms`.
 * - Slots: `slots.inject(name, callback)` plus
 *   `slots.register(registration, component)` for `plugins.row.config` and
 *   `settings.section`.
 * - Locale: `locale.register(namespace, { zh, en })` and
 *   `locale.bind(namespace)(key)`.
 * - Config form controller from `configForms.get(entryId)`: `getSnapshot()`,
 *   `subscribe(listener)`, and `mutate(ops, revision)`. Pages consume a
 *   normalized `{ state, mutate }` view; `createFormView` builds one from a
 *   controller, and `readFormFields` / `submitForm` wrap both entry paths.
 * - HTTP: catalog routes live on the host Web server and rely on its session,
 *   so requests are sent with `credentials: 'same-origin'`.
 */

import { ENTRY_ID, NS } from './constants.js'

export const SLOT_PLUGINS_ROW = 'plugins.row.config'
export const SLOT_SETTINGS_SECTION = 'settings.section'
export const CLIENT_SERVICE_NAMES = Object.freeze(['slots', 'locale', 'configForms'])

/** Register this module with DSH's client module loader. */
export function defineClientModule({ id, initRuntime, createPlugin }) {
  const loader = globalThis.window?.__ModuleLoader__
  if (loader === undefined || typeof loader.load !== 'function') {
    throw new Error('DSH client module loader is not available')
  }
  loader.load({
    id,
    factory(require) {
      initRuntime(require('react'))
      return createPlugin()
    },
  })
}

/** Read a client service from the plugin context, tolerating older hosts. */
export function readClientService(ctx, name) {
  return typeof ctx?.get === 'function' ? ctx.get(name) : undefined
}

export function registerLocale(locale, dictionaries) {
  return locale.register(NS, dictionaries)
}

/** A translator bound to this plugin's locale namespace. */
export function canBindLocale(locale) {
  return typeof locale.bind === 'function'
}

export function localeTranslator(locale) {
  return key => locale.bind(NS)(key)
}

export function injectSlot(slots, name, callback) {
  return slots.inject(name, callback)
}

export function registerSlot(slots, registration, component) {
  return slots.register(registration, component)
}

/** The config form controller when the host exposes one for this entry. */
export function readConfigForm(configForms) {
  if (configForms === undefined || configForms === null || typeof configForms.get !== 'function') return undefined
  return configForms.get(ENTRY_ID)
}

export function readConfigSnapshot(controller) {
  return controller.getSnapshot()
}

export function subscribeConfig(controller, listener) {
  return controller.subscribe(listener)
}

export function mutateConfig(controller, ops, revision) {
  return controller.mutate(ops, revision)
}

/** Normalized `{ state, mutate }` view over a host config controller. */
export function createFormView(controller, state) {
  return {
    state,
    mutate: (ops, revision) => mutateConfig(controller, ops, revision),
  }
}

/**
 * Read the fields the page needs from a form view. Host snapshot shape:
 * `{ status, writable, revision, value }`.
 */
export function readFormFields(form) {
  const state = form && form.state
  const status = state ? state.status : 'unavailable'
  const ready = status === 'ready' && state && state.value && typeof state.value === 'object'
  const writable = Boolean(ready && state.writable)
  const revision = state ? state.revision : undefined
  const revisionNumber = typeof revision === 'number' ? revision : undefined
  const values = ready ? state.value : {}
  return { status, ready, writable, revisionNumber, values }
}

/** Submit config edit operations through a form view (slot-provided or controller-backed). */
export function submitForm(form, ops, revision) {
  if (form === undefined || form === null || typeof form.mutate !== 'function') return Promise.resolve(false)
  return form.mutate(ops, revision)
}

/** Whether the page is in a hidden tab (false when no DOM is present). */
export function isPageHidden() {
  return typeof document !== 'undefined' && document.hidden === true
}

/** Subscribe to visibility changes; returns a disposer (no-op without a DOM). */
export function onVisibilityChange(listener) {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return () => {}
  const handler = () => listener()
  document.addEventListener('visibilitychange', handler)
  return () => {
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', handler)
    }
  }
}

/** GET/POST a JSON route with the host Web session attached. */
export async function fetchJson(url, { method = 'GET', signal } = {}) {
  const response = await fetch(url, {
    method, credentials: 'same-origin', cache: 'no-store',
    headers: { accept: 'application/json' }, signal,
  })
  if (!response.ok) throw new Error(`request failed with status ${response.status}`)
  return response.json()
}
