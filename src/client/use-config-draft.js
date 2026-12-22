import { useCallback, useEffect, useMemo, useState } from './runtime.js'
import { readFormFields, submitForm } from './host-adapter.js'
import { patternMode } from './matching.js'
import {
  makeDraft,
  normalizeOverrides,
  normalizeStrings,
  overrideSignature,
  parsePatterns,
  sameStrings,
} from './catalog.js'

/**
 * Editable copy of the plugin's config form: staged draft, dirty tracking,
 * per-tool toggle/reset, and saving only the fields that changed.
 */
export function useConfigDraft(form) {
  const { status, ready, writable, revisionNumber, values } = readFormFields(form)

  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  const saved = useMemo(() => ({
    confirmPatterns: normalizeStrings(values.confirmPatterns),
    exemptPatterns: normalizeStrings(values.exemptPatterns),
    toolOverrides: normalizeOverrides(values.toolOverrides),
  }), [values])
  const savedSignature = useMemo(() => ({
    confirmPatterns: JSON.stringify(saved.confirmPatterns),
    exemptPatterns: JSON.stringify(saved.exemptPatterns),
    toolOverrides: overrideSignature(saved.toolOverrides),
  }), [saved])

  useEffect(() => {
    setDraft(null)
  }, [revisionNumber])

  const working = draft || makeDraft(saved)
  const confirmPatterns = useMemo(() => parsePatterns(working.confirmText), [working.confirmText])
  const exemptPatterns = useMemo(() => parsePatterns(working.exemptText), [working.exemptText])
  const overrideMap = useMemo(
    () => new Map(working.toolOverrides.map(entry => [entry.name, entry.mode])),
    [working.toolOverrides],
  )
  const dirty = !sameStrings(confirmPatterns, saved.confirmPatterns)
    || !sameStrings(exemptPatterns, saved.exemptPatterns)
    || overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides
  const canEdit = writable && !saving

  const clearMessage = useCallback(() => setMessage(null), [])
  const changePattern = useCallback((field, text) => {
    setDraft(previous => {
      const next = previous || makeDraft(saved)
      return { ...next, [field]: text }
    })
    clearMessage()
  }, [saved, clearMessage])
  const toggleTool = useCallback((name, alias) => {
    setDraft(previous => {
      const current = previous || makeDraft(saved)
      const baseMode = patternMode(
        name,
        parsePatterns(current.confirmText),
        parsePatterns(current.exemptText),
        alias,
      )
      const existing = current.toolOverrides.find(entry => entry.name === name)
        || current.toolOverrides.find(entry => entry.name === alias)
      const currentMode = existing ? existing.mode : baseMode
      const nextMode = currentMode === 'ask' ? 'allow' : 'ask'
      const overrides = current.toolOverrides.filter(entry => entry.name !== name && entry.name !== alias)
      if (nextMode !== baseMode) overrides.push({ name, mode: nextMode })
      overrides.sort((left, right) => left.name.localeCompare(right.name))
      return { ...current, toolOverrides: overrides }
    })
    clearMessage()
  }, [saved, clearMessage])
  const resetTool = useCallback((name, alias) => {
    setDraft(previous => {
      const current = previous || makeDraft(saved)
      return {
        ...current,
        toolOverrides: current.toolOverrides.filter(entry => entry.name !== name && entry.name !== alias),
      }
    })
    clearMessage()
  }, [saved, clearMessage])
  const resetAllTools = useCallback(() => {
    setDraft(previous => ({ ...(previous || makeDraft(saved)), toolOverrides: [] }))
    clearMessage()
  }, [saved, clearMessage])
  const discard = useCallback(() => {
    setDraft(null)
    clearMessage()
  }, [clearMessage])
  const save = useCallback(async () => {
    if (!ready || !writable || saving || !dirty || !form) return
    const nextConfirm = parsePatterns(working.confirmText)
    const nextExempt = parsePatterns(working.exemptText)
    const ops = []
    if (!sameStrings(nextConfirm, saved.confirmPatterns)) {
      ops.push({ op: 'set', path: ['confirmPatterns'], value: nextConfirm })
    }
    if (!sameStrings(nextExempt, saved.exemptPatterns)) {
      ops.push({ op: 'set', path: ['exemptPatterns'], value: nextExempt })
    }
    if (overrideSignature(working.toolOverrides) !== savedSignature.toolOverrides) {
      ops.push({ op: 'set', path: ['toolOverrides'], value: working.toolOverrides })
    }
    if (ops.length === 0) {
      setDraft(null)
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      const accepted = await submitForm(form, ops, revisionNumber)
      if (accepted) {
        setDraft(null)
        setMessage('saved')
      } else {
        setMessage('saveFailed')
      }
    } catch {
      setMessage('saveFailed')
    } finally {
      setSaving(false)
    }
  }, [ready, writable, saving, dirty, form, working, saved, savedSignature, revisionNumber])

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
    save,
  }
}
