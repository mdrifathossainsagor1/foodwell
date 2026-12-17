import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, BellOff, CheckCheck, EllipsisVertical, LoaderCircle, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import BrandLogo from './BrandLogo'

function decodeApplicationKey(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function safeHref(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '/'
}

export default function NotificationCenter({ request, identity }) {
  const navigate = useNavigate()
  const location = useLocation()
  const centerRef = useRef(null)
  const [headerHost, setHeaderHost] = useState(null)
  const [available, setAvailable] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [permission, setPermission] = useState(() => (
    'Notification' in window ? window.Notification.permission : 'unsupported'
  ))
  const [pushEnabled, setPushEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [panelPosition, setPanelPosition] = useState(null)
  const seenIds = useRef(null)
  const routePath = window.location.hash.startsWith('#/')
    ? window.location.hash.slice(1).split('?')[0]
    : location.pathname
  const headerSelector = routePath === '/'
    ? '.dp-actions'
    : ['/for-store-owners', '/plans'].includes(routePath)
      ? '.fw-nav-actions'
      : /^\/(?:owner|admin)(?:\/|$)/.test(routePath)
        ? '.workspace-header'
        : /^\/staff(?:\/|$)/.test(routePath)
          ? '.staff-header'
          : routePath.startsWith('/store/')
            ? '.fs-header-actions'
            : routePath.startsWith('/customer/profile')
              ? '.customer-profile-header'
              : null
  const shouldCheck = Boolean(headerSelector)

  useEffect(() => {
    if (!headerSelector) return undefined
    const updateHeaderHost = () => {
      const nextHost = document.querySelector(headerSelector)
      setHeaderHost((current) => current === nextHost ? current : nextHost)
    }
    const observer = new MutationObserver(updateHeaderHost)
    observer.observe(document.body, { childList: true, subtree: true })
    const lookupTimer = window.setTimeout(updateHeaderHost, 0)
    return () => {
      observer.disconnect()
      window.clearTimeout(lookupTimer)
    }
  }, [headerSelector])

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!centerRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const refresh = useCallback(async () => {
    const result = await request('/api/notifications')
    const incoming = result.notifications || []
    if (seenIds.current) {
      const newNotification = incoming.find((item) => !seenIds.current.has(item.id))
      if (newNotification) {
        setToast(newNotification)
        window.setTimeout(() => setToast((current) => current?.id === newNotification.id ? null : current), 6500)
      }
    }
    seenIds.current = new Set(incoming.map((item) => item.id))
    setAvailable(Boolean(result.available))
    setNotifications(incoming)
    setUnreadCount(Number(result.unreadCount) || 0)
    setError('')
  }, [request])

  useEffect(() => {
    if (!shouldCheck) return undefined
    let active = true
    let loading = false
    const poll = async () => {
      if (loading || document.visibilityState === 'hidden') return
      loading = true
      try {
        await refresh()
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        loading = false
      }
    }
    poll()
    const timer = window.setInterval(poll, 10000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') poll()
    }
    const onServiceWorkerMessage = (event) => {
      if (event.data?.type === 'foodwell-push') poll()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage)
    }
  }, [identity, refresh, shouldCheck])

  useEffect(() => {
    if (!available || !('serviceWorker' in navigator) || !('PushManager' in window)) return undefined
    let active = true
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => { if (active) setPushEnabled(Boolean(subscription)) })
      .catch((subscriptionError) => { if (active) setError(subscriptionError.message) })
    return () => { active = false }
  }, [available])

  const enablePush = async () => {
    setBusy(true)
    setError('')
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('This browser does not support background notifications.')
      }
      const granted = await window.Notification.requestPermission()
      setPermission(granted)
      if (granted !== 'granted') throw new Error('Allow notifications in your browser settings to receive order updates.')
      const config = await request('/api/notifications/config')
      if (!config.publicKey) throw new Error('Background notifications are not configured on the server yet.')
      const registration = await navigator.serviceWorker.register('/service-worker.js')
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationKey(config.publicKey),
      })
      await request('/api/notifications/subscribe', {
        method: 'POST',
        body: { subscription: subscription.toJSON() },
      })
      setPushEnabled(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const disablePush = async () => {
    setBusy(true)
    setError('')
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        await request('/api/notifications/subscribe', {
          method: 'DELETE',
          body: { endpoint: subscription.endpoint },
        })
        await subscription.unsubscribe()
      }
      setPushEnabled(false)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const openNotification = async (notification) => {
    try {
      if (!notification.read_at) {
        await request(`/api/notifications/${encodeURIComponent(notification.id)}/read`, {
          method: 'POST',
          body: {},
        })
        setNotifications((current) => current.map((item) => item.id === notification.id
          ? { ...item, read_at: new Date().toISOString() }
          : item))
        setUnreadCount((current) => Math.max(0, current - 1))
      }
      setToast(null)
      setOpen(false)
      navigate(safeHref(notification.href))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const markAllRead = async () => {
    setBusy(true)
    setError('')
    try {
      await request('/api/notifications/read-all', { method: 'POST', body: {} })
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || readAt })))
      setUnreadCount(0)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const togglePanel = () => {
    if (!open) {
      const trigger = centerRef.current?.querySelector('.notification-menu-button')
      if (trigger) {
        const bounds = trigger.getBoundingClientRect()
        const panelHeight = Math.min(690, window.innerHeight * 0.78)
        setPanelPosition({
          top: Math.max(12, Math.min(bounds.bottom + 12, window.innerHeight - panelHeight - 12)),
          right: Math.max(12, window.innerWidth - bounds.right),
        })
      }
    }
    setOpen((current) => !current)
  }

  if (!available || !shouldCheck || !headerHost) return null

  return createPortal(
    <aside className="notification-center" ref={centerRef}>
      {toast && <button className="notification-toast" type="button" onClick={() => openNotification(toast)}>
        <span className="notification-toast-icon"><BrandLogo className="notification-logo" /></span>
        <span><strong>{toast.title}</strong><small>{toast.body}</small></span>
        <span className="notification-toast-close" onClick={(event) => { event.stopPropagation(); setToast(null) }} aria-label="Dismiss notification"><X size={15} /></span>
      </button>}
      {open && <section className="notification-panel" role="dialog" aria-label="Notifications" aria-modal="false" style={panelPosition ? { top: `${panelPosition.top}px`, right: `${panelPosition.right}px` } : undefined}>
        <header className="notification-panel-head">
          <div className="notification-panel-brand">
            <span className="notification-brand-mark"><BrandLogo className="notification-logo" /></span>
            <span><strong>FoodWell</strong><small>{unreadCount ? `${unreadCount} new updates` : 'You’re all caught up'}</small></span>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications"><X size={18} /></button>
        </header>
        <div className="notification-panel-title">
          <div><span>YOUR ACTIVITY</span><strong>Notifications</strong></div>
          {unreadCount > 0 && <span className="notification-unread-count">{unreadCount > 99 ? '99+' : unreadCount} unread</span>}
        </div>
        <div className="notification-push-setting">
          <span className="notification-push-icon">{pushEnabled ? <Bell size={17} /> : <BellOff size={17} />}</span>
          <span><strong>{pushEnabled ? 'Browser alerts enabled' : 'Get alerts when away'}</strong><small>{pushEnabled ? 'Order and account updates can reach this device.' : 'Allow browser notifications for order and account updates.'}</small></span>
          <button type="button" disabled={busy || permission === 'denied' || permission === 'unsupported'} onClick={pushEnabled ? disablePush : enablePush}>
            {busy ? <LoaderCircle size={15} className="notification-spinner" /> : pushEnabled ? 'Turn off' : 'Enable'}
          </button>
        </div>
        {!pushEnabled && !busy && permission === 'denied' && <p className="notification-permission-note">Notifications are blocked in browser settings. Allow them for this site to enable alerts.</p>}
        {!pushEnabled && !busy && permission !== 'denied' && permission !== 'unsupported' && <p className="notification-permission-note">Keep this panel open for push setup; permission is requested only after you press Enable.</p>}
        {unreadCount > 0 && <button type="button" className="notification-mark-all" disabled={busy} onClick={markAllRead}><CheckCheck size={15} /> Mark all as read</button>}
        {error && <p className="notification-error" role="alert">{error}</p>}
        <div className="notification-list">
          {notifications.length ? notifications.map((item) => (
            <button type="button" className={`notification-item${item.read_at ? '' : ' is-unread'}`} key={item.id} onClick={() => openNotification(item)}>
              <span className="notification-item-icon"><BrandLogo className="notification-logo" /></span>
              <span className="notification-item-copy"><strong>{item.title}</strong><small>{item.body}</small><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></span>
              {!item.read_at && <span className="notification-item-dot" />}
            </button>
          )) : <div className="notification-empty"><span className="notification-empty-mark"><BrandLogo className="notification-logo" /></span><strong>All caught up</strong><span>New order, review and account updates will appear here.</span></div>}
        </div>
      </section>}
      <button className="notification-menu-button" type="button" aria-label={`Open notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={open} aria-haspopup="dialog" onClick={togglePanel}>
        <EllipsisVertical size={21} />
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      <div className="notification-live-region" aria-live="polite" aria-atomic="true">{toast ? `${toast.title}. ${toast.body}` : ''}</div>
    </aside>,
    headerHost,
  )
}
