import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { apiRequest } from './api'
import LanguageControl from './components/LanguageControl'
import BrandLogo from './components/BrandLogo'
import NotificationCenter from './components/NotificationCenter'
import { getSavedLanguage, observeDocumentTranslations, saveLanguage, translateDocument } from './i18n'
import { applyPageMetadata, getPageMetadata } from './seo'
import { trackMetaPageView } from './metaPixel'
import './App.css'

const AuthPage = lazy(() => import('./pages/AuthPage'))
const OwnerApp = lazy(() => import('./pages/OwnerApp'))
const PlatformAdmin = lazy(() => import('./pages/PlatformAdmin'))
const Storefront = lazy(() => import('./pages/Storefront'))
const CustomerProfilePage = lazy(() => import('./pages/CustomerProfilePage'))
const LandingPage = lazy(() => import('./pages/LandingPage'))
const DemoWorkspace = lazy(() => import('./pages/DemoExperience').then((module) => ({ default: module.DemoWorkspace })))
const DemoStorefront = lazy(() => import('./pages/DemoExperience').then((module) => ({ default: module.DemoStorefront })))
const DiscoveryLanding = lazy(() => import('./pages/DiscoveryLanding'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const FaqPage = lazy(() => import('./pages/FaqPage'))
const TutorialPage = lazy(() => import('./pages/TutorialPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const RefundPage = lazy(() => import('./pages/RefundPage'))
const StaffPortal = lazy(() => import('./pages/StaffPortal'))

function App() {
  const [language, setLanguage] = useState(getSavedLanguage)
  const languageRef = useRef(language)
  const [csrfToken, setCsrfToken] = useState('')
  const csrfTokenRef = useRef(csrfToken)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [serverError, setServerError] = useState('')
  const [adminExists, setAdminExists] = useState(null)
  const [cloudflareRuntime, setCloudflareRuntime] = useState(false)
  const request = useCallback((path, options) => apiRequest(path, options, csrfTokenRef.current), [])
  const changeLanguage = () => {
    saveLanguage('en')
    setLanguage('en')
  }

  useEffect(() => {
    csrfTokenRef.current = csrfToken
  }, [csrfToken])

  useEffect(() => observeDocumentTranslations(() => languageRef.current), [])
  useEffect(() => {
    languageRef.current = language
    saveLanguage(language)
    translateDocument()
  }, [language])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      try {
        const [healthResult, sessionResult, adminResult, userResult] = await Promise.allSettled([
          apiRequest('/api/health'),
          apiRequest('/api/auth/csrf'),
          apiRequest('/api/auth/admin-status'),
          apiRequest('/api/auth/me'),
        ])
        if (!active) return
        if (healthResult.status === 'rejected') throw healthResult.reason
        if (sessionResult.status === 'rejected') throw sessionResult.reason
        if (adminResult.status === 'rejected') throw adminResult.reason
        if (userResult.status === 'rejected' && !userResult.reason.message.includes('sign in')) throw userResult.reason
        setCloudflareRuntime(healthResult.value.runtime === 'cloudflare-workers')
        setCsrfToken(sessionResult.value.csrfToken)
        setAdminExists(adminResult.value.adminExists)
        if (userResult.status === 'fulfilled') setUser(userResult.value.user)
      } catch (error) {
        if (active) setServerError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [])

  if (loading) return <LoadingSplash />
  if (serverError) {
    return <main className="loading-view"><LanguageControl language={language} onChange={changeLanguage} /><h1>Restaurant platform unavailable</h1><p>{serverError}</p><p>Start the API and frontend with <code>npm run dev</code>. If they use different ports or hosts, set <code>VITE_API_PROXY_TARGET</code> in <code>.env</code> to the backend origin and restart the frontend.</p><p>Check that <code>/api/health</code> responds from the same origin as this page.</p></main>
  }

  const logout = async (navigate, destination = '/login') => {
    try {
      await request('/api/auth/logout', { method: 'POST' })
      setUser(null)
      const session = await apiRequest('/api/auth/csrf')
      setCsrfToken(session.csrfToken)
      navigate(destination)
    } catch (error) {
      setServerError(error.message)
    }
  }

  const hashRoute = window.location.hash.startsWith('#/')
  if (hashRoute) {
    return (
      <HashRouter>
        <RouteMetadata language={language} />
        <RouteScrollRestoration />
        <NotificationCenter request={request} identity={user?.id} />
        <Suspense fallback={<LoadingSplash />}>
          <Routes>
            <Route path="/admin" element={<AdminEntry user={user} adminExists={adminExists} setAdminExists={setAdminExists} request={request} setUser={setUser} setCsrfToken={setCsrfToken} logout={logout} cloudflareRuntime={cloudflareRuntime} language={language} onChangeLanguage={changeLanguage} />} />
            <Route path="/store/:slug" element={<Storefront request={request} language={language} onChangeLanguage={changeLanguage} />} />
            <Route path="/customer/profile" element={<CustomerProfilePage request={request} setCsrfToken={setCsrfToken} language={language} onChangeLanguage={changeLanguage} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    )
  }

  return (
    <BrowserRouter>
      <RouteMetadata language={language} />
      <RouteScrollRestoration />
    <NotificationCenter request={request} identity={user?.id} />
      <Suspense fallback={<LoadingSplash />}>
        <Routes>
          <Route path="/store/:slug" element={<Storefront request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/login" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="login" language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/signup" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="signup" language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/staff" element={<StaffPortal request={request} setCsrfToken={setCsrfToken} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/customer/profile" element={<CustomerProfilePage request={request} setCsrfToken={setCsrfToken} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/demo/store" element={<DemoStorefront language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/demo/*" element={<DemoWorkspace />} />
          <Route path="/owner/*" element={user?.role === 'owner' ? <OwnerRoute request={request} user={user} logout={logout} language={language} onChangeLanguage={changeLanguage} /> : user ? <HomeRedirect user={user} /> : <Navigate to="/login" replace />} />
          <Route path="/for-store-owners" element={<LandingPage request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/plans" element={<LandingPage request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/contact" element={<ContactPage language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/faq" element={<FaqPage language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/tutorial" element={<TutorialPage request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/help" element={<TutorialPage request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/terms" element={<TermsPage language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/privacy" element={<PrivacyPage language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/refund" element={<RefundPage language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/" element={user ? <HomeRedirect user={user} /> : <DiscoveryLanding request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

function RouteMetadata({ language }) {
  const location = useLocation()

  useEffect(() => {
    trackMetaPageView(location.pathname)
  }, [location.pathname])

  useEffect(() => {
    if (/^\/store\/[^/]+/.test(location.pathname)) return
    applyPageMetadata({
      pathname: location.pathname,
      language,
      ...getPageMetadata(location.pathname, language),
    })
  }, [location.pathname, language])

  return null
}

function RouteScrollRestoration() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(new Map())
  const previousLocation = useRef(location)

  useLayoutEffect(() => {
    const key = location.key
    const savePosition = () => {
      const position = { x: window.scrollX, y: window.scrollY }
      positions.current.set(key, position)
      try {
        window.sessionStorage.setItem(`foodwell-scroll:${key}`, JSON.stringify(position))
      } catch (error) {
        console.warn('Unable to save the previous page scroll position:', error)
      }
    }
    window.addEventListener('scroll', savePosition, { passive: true })
    return () => {
      savePosition()
      window.removeEventListener('scroll', savePosition)
    }
  }, [location.key])

  useLayoutEffect(() => {
    const samePath = previousLocation.current.pathname === location.pathname
    previousLocation.current = location
    if (samePath && navigationType !== 'POP') return

    let position = positions.current.get(location.key)
    if (!position && navigationType === 'POP') {
      try {
        position = JSON.parse(window.sessionStorage.getItem(`foodwell-scroll:${location.key}`) || 'null')
      } catch (error) {
        console.warn('Unable to restore the previous page scroll position:', error)
      }
    }
    let observer
    let fallbackTimer
    let timeout
    let restored = false
    const cleanupRestoration = () => {
      observer?.disconnect()
      if (fallbackTimer) window.clearInterval(fallbackTimer)
      if (timeout) window.clearTimeout(timeout)
    }
    const restoreWhenReady = () => {
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      if (maxY < position.y) return false
      window.scrollTo(position.x, position.y)
      restored = true
      cleanupRestoration()
      return true
    }
    const frame = window.requestAnimationFrame(() => {
      if (location.hash) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView()
      } else if (navigationType === 'POP' && position) {
        if (!restoreWhenReady()) {
          if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(restoreWhenReady)
            observer.observe(document.documentElement)
            observer.observe(document.body)
          } else {
            fallbackTimer = window.setInterval(restoreWhenReady, 100)
          }
          timeout = window.setTimeout(() => {
            if (restored) return
            const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
            window.scrollTo(position.x, Math.min(position.y, maxY))
            cleanupRestoration()
          }, 3000)
        }
      } else {
        window.scrollTo(0, 0)
      }
    })
    return () => {
      window.cancelAnimationFrame(frame)
      cleanupRestoration()
    }
  }, [location, navigationType])

  return null
}

function HomeRedirect({ user }) {
  if (user.role === 'platform_admin') return <PlatformAdminRedirect />
  return <Navigate to="/owner" replace />
}

function PlatformAdminRedirect() {
  useEffect(() => { window.location.replace('/#/admin') }, [])
  return <LoadingSplash />
}

function LoadingSplash() {
  return (
    <main className="app-splash" role="status" aria-label="FoodWell is loading">
      <div className="app-splash-glow" aria-hidden="true" />
      <div className="app-splash-content">
        <BrandLogo className="app-splash-logo" />
        <p className="app-splash-brand">FoodWell</p>
        <p className="app-splash-tagline">Restaurant operations, made clear.</p>
        <div className="app-splash-progress" aria-hidden="true"><span /></div>
        <p className="app-splash-status">Preparing your workspace</p>
      </div>
    </main>
  )
}

function OwnerRoute({ request, user, logout, language, onChangeLanguage }) {
  const navigate = useNavigate()
  return <OwnerApp request={request} user={user} onLogout={() => logout(navigate)} language={language} onChangeLanguage={onChangeLanguage} />
}

function AdminRoute({ request, user, logout, cloudflareRuntime, language, onChangeLanguage }) {
  const navigate = useNavigate()
  return <PlatformAdmin request={request} user={user} onLogout={() => logout(navigate, '/admin')} cloudflareRuntime={cloudflareRuntime} language={language} onChangeLanguage={onChangeLanguage} />
}

function AdminEntry({ user, adminExists, setAdminExists, request, setUser, setCsrfToken, logout, cloudflareRuntime, language, onChangeLanguage }) {
  const navigate = useNavigate()
  if (!adminExists) {
    return <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} setAdminExists={setAdminExists} cloudflareRuntime={cloudflareRuntime} mode="admin-setup" language={language} onChangeLanguage={onChangeLanguage} />
  }
  if (user?.role === 'platform_admin') return <AdminRoute request={request} user={user} logout={logout} cloudflareRuntime={cloudflareRuntime} language={language} onChangeLanguage={onChangeLanguage} />
  if (user) {
    return (
      <main className="loading-view">
        <h1>Platform administrator access required</h1>
        <p>This account does not have platform administrator access.</p>
        <button className="secondary-button" onClick={() => logout(navigate, '/admin')}>Sign out and use another account</button>
      </main>
    )
  }
  return <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="admin" language={language} onChangeLanguage={onChangeLanguage} />
}

export default App
