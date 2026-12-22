import { useCallback, useEffect, useRef, useState } from './runtime.js'
import { CATALOG_REFRESH_URL, STATUS_POLL_MS, TOOLS_URL } from './constants.js'
import { fetchJson, isPageHidden, onVisibilityChange } from './host-adapter.js'
import { catalogSignature, chooseDefaultServer, normalizeCatalog } from './catalog.js'

const INITIAL_CATALOG = { status: 'loading', items: [], servers: [] }

/**
 * Catalog loading, server selection, explicit refresh, and status polling.
 * Opening or retrying the page only reads the catalog (GET); restarting
 * offline servers is reserved for the explicit refresh action (POST).
 */
export function useCatalog(view) {
  const [catalogState, setCatalogState] = useState(INITIAL_CATALOG)
  const [selectedServer, setSelectedServer] = useState(null)
  // `id` re-triggers the load effect; `method` picks GET vs POST.
  const [loadRequest, setLoadRequest] = useState({ id: 0, method: 'GET' })
  const refreshButtonRef = useRef(null)
  const pendingFocusRef = useRef(false)
  const pollSignatureRef = useRef('')

  useEffect(() => {
    if (view !== 'page' && view !== 'settings') return undefined
    let cancelled = false
    const controller = new AbortController()
    setCatalogState(INITIAL_CATALOG)
    const refresh = loadRequest.method === 'POST'
    fetchJson(refresh ? CATALOG_REFRESH_URL : TOOLS_URL, {
      method: loadRequest.method, signal: controller.signal,
    }).then(body => {
      if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error('invalid catalog response')
      const catalog = normalizeCatalog(body)
      if (!cancelled) {
        pollSignatureRef.current = catalogSignature(catalog)
        setCatalogState({ status: 'ready', items: catalog.tools, servers: catalog.servers })
        setSelectedServer(previous => chooseDefaultServer(catalog.servers, previous))
      }
    }).catch(error => {
      if (!cancelled && (!error || error.name !== 'AbortError')) {
        setCatalogState({ status: 'error', items: [], servers: [] })
      }
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [view, loadRequest])

  useEffect(() => {
    if (!pendingFocusRef.current) return
    pendingFocusRef.current = false
    if (refreshButtonRef.current && typeof refreshButtonRef.current.focus === 'function') {
      refreshButtonRef.current.focus()
    }
  }, [catalogState.status])

  useEffect(() => {
    if ((view !== 'page' && view !== 'settings') || catalogState.status !== 'ready') return undefined
    let cancelled = false
    let inFlight = false
    const controller = new AbortController()
    const poll = () => {
      if (cancelled || inFlight) return
      // Skip hidden tabs; the visibility listener resumes immediately.
      if (isPageHidden()) return
      inFlight = true
      fetchJson(TOOLS_URL, { method: 'GET', signal: controller.signal }).then(body => {
        if (!body || body.ok !== true || !Array.isArray(body.tools)) throw new Error('invalid catalog response')
        return normalizeCatalog(body)
      }).then(catalog => {
        if (cancelled) return
        const signature = catalogSignature(catalog)
        if (signature === pollSignatureRef.current) return
        pollSignatureRef.current = signature
        setCatalogState({ status: 'ready', items: catalog.tools, servers: catalog.servers })
        setSelectedServer(previous => chooseDefaultServer(catalog.servers, previous))
      }).catch(() => {
        // Keep the last good snapshot on a transient status poll failure.
      }).finally(() => {
        inFlight = false
      })
    }
    const timer = setInterval(poll, STATUS_POLL_MS)
    const stopVisibility = onVisibilityChange(() => {
      if (!cancelled) poll()
    })
    return () => {
      cancelled = true
      clearInterval(timer)
      stopVisibility()
      controller.abort()
    }
  }, [view, catalogState.status])

  const requestCatalog = useCallback((method) => {
    pendingFocusRef.current = true
    setLoadRequest(previous => ({ id: previous.id + 1, method }))
  }, [])
  const retryCatalog = useCallback(() => requestCatalog('GET'), [requestCatalog])
  const refreshCatalog = useCallback(() => requestCatalog('POST'), [requestCatalog])
  const selectedServerInfo = catalogState.servers.find(server => server.name === selectedServer) || null

  return {
    catalogState,
    selectedServer,
    selectedServerInfo,
    setSelectedServer,
    refreshButtonRef,
    refreshing: catalogState.status === 'loading',
    refreshCatalog,
    retryCatalog,
  }
}
