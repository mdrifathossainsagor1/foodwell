import { useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { MoreVertical } from 'lucide-react'
import { apiRequest } from './api'
import AuthPage from './pages/AuthPage'
import OwnerApp from './pages/OwnerApp'
import PlatformAdmin from './pages/PlatformAdmin'
import Storefront from './pages/Storefront'
import LandingPage from './pages/LandingPage'
import StaffPortal from './pages/StaffPortal'
import { getSavedLanguage, observeDocumentTranslations, saveLanguage, translateDocument } from './i18n'
import './App.css'

function App() {
  const [language, setLanguage] = useState(getSavedLanguage)
  const languageRef = useRef(language)
  const [csrfToken, setCsrfToken] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [serverError, setServerError] = useState('')
  const [adminExists, setAdminExists] = useState(null)
  const [cloudflareRuntime, setCloudflareRuntime] = useState(false)
  const request = useCallback((path, options) => apiRequest(path, options, csrfToken), [csrfToken])
  const changeLanguage = (nextLanguage) => {
    saveLanguage(nextLanguage)
    setLanguage(nextLanguage)
  }

  useEffect(() => observeDocumentTranslations(() => languageRef.current), [])
  useEffect(() => {
    languageRef.current = language
    saveLanguage(language)
    translateDocument(language)
  }, [language])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      try {
        const health = await apiRequest('/api/health')
        if (active) setCloudflareRuntime(health.runtime === 'cloudflare-workers')
        const session = await apiRequest('/api/auth/csrf')
        if (!active) return
        setCsrfToken(session.csrfToken)
        const adminStatus = await apiRequest('/api/auth/admin-status')
        if (!active) return
        setAdminExists(adminStatus.adminExists)
        try {
          const result = await apiRequest('/api/auth/me')
          if (active) setUser(result.user)
        } catch (error) {
          if (!error.message.includes('sign in')) throw error
        }
      } catch (error) {
        if (active) setServerError(error.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [])

  if (loading) return <><LanguageSwitcher language={language} onChange={changeLanguage} /><main className="loading-view">Connecting to restaurant platform…</main></>
  if (serverError) {
    return <><LanguageSwitcher language={language} onChange={changeLanguage} /><main className="loading-view"><h1>Restaurant platform unavailable</h1><p>{serverError}</p><p>Start the API and frontend with <code>npm run dev</code>. If they use different ports or hosts, set <code>VITE_API_PROXY_TARGET</code> in <code>.env</code> to the backend origin and restart the frontend.</p><p>Check that <code>/api/health</code> responds from the same origin as this page.</p></main></>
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
      <>
        <LanguageSwitcher language={language} onChange={changeLanguage} />
        <HashRouter>
          <Routes>
            <Route path="/admin" element={<AdminEntry user={user} adminExists={adminExists} setAdminExists={setAdminExists} request={request} setUser={setUser} setCsrfToken={setCsrfToken} logout={logout} cloudflareRuntime={cloudflareRuntime} />} />
            <Route path="/store/:slug" element={<Storefront request={request} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </HashRouter>
      </>
    )
  }

  return (
    <BrowserRouter>
      <>
        <LanguageSwitcher language={language} onChange={changeLanguage} />
        <Routes>
          <Route path="/store/:slug" element={<Storefront request={request} />} />
          <Route path="/login" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="login" />} />
          <Route path="/signup" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="signup" />} />
          <Route path="/staff" element={<StaffPortal request={request} setCsrfToken={setCsrfToken} />} />
          <Route path="/owner/*" element={user?.role === 'owner' ? <OwnerRoute request={request} user={user} logout={logout} /> : user ? <HomeRedirect user={user} /> : <Navigate to="/login" replace />} />
          <Route path="/" element={user ? <HomeRedirect user={user} /> : <LandingPage request={request} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </>
    </BrowserRouter>
  )
}

function LanguageSwitcher({ language, onChange }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  return (
    <div className="language-menu">
      <button
        className="language-menu-trigger"
        type="button"
        aria-label={language === 'bn' ? 'ভাষার বিকল্প' : 'Language options'}
        aria-haspopup="menu"
        aria-expanded={open}
        title={language === 'bn' ? 'ভাষা পরিবর্তন' : 'Change language'}
        onClick={() => setOpen((current) => !current)}
      >
        <MoreVertical size={19} />
      </button>
      {open && <div className="language-menu-popover" role="menu">
        <span>{language === 'bn' ? 'ভাষা নির্বাচন করুন' : 'Choose language'}</span>
        <button type="button" role="menuitemradio" aria-checked={language === 'bn'} onClick={() => { onChange('bn'); setOpen(false) }}>বাংলা {language === 'bn' ? '✓' : ''}</button>
        <button type="button" role="menuitemradio" aria-checked={language === 'en'} onClick={() => { onChange('en'); setOpen(false) }}>English {language === 'en' ? '✓' : ''}</button>
      </div>}
    </div>
  )
}

function HomeRedirect({ user }) {
  if (user.role === 'platform_admin') return <PlatformAdminRedirect />
  return <Navigate to="/owner" replace />
}

function PlatformAdminRedirect() {
  useEffect(() => { window.location.replace('/#/admin') }, [])
  return <main className="loading-view">Opening platform administration…</main>
}

function OwnerRoute({ request, user, logout }) {
  const navigate = useNavigate()
  return <OwnerApp request={request} user={user} onLogout={() => logout(navigate)} />
}

function AdminRoute({ request, user, logout, cloudflareRuntime }) {
  const navigate = useNavigate()
  return <PlatformAdmin request={request} user={user} onLogout={() => logout(navigate, '/admin')} cloudflareRuntime={cloudflareRuntime} />
}

function AdminEntry({ user, adminExists, setAdminExists, request, setUser, setCsrfToken, logout, cloudflareRuntime }) {
  const navigate = useNavigate()
  if (!adminExists) {
    return <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} setAdminExists={setAdminExists} cloudflareRuntime={cloudflareRuntime} mode="admin-setup" />
  }
  if (user?.role === 'platform_admin') return <AdminRoute request={request} user={user} logout={logout} cloudflareRuntime={cloudflareRuntime} />
  if (user) {
    return (
      <main className="loading-view">
        <h1>Platform administrator access required</h1>
        <p>This account does not have platform administrator access.</p>
        <button className="secondary-button" onClick={() => logout(navigate, '/admin')}>Sign out and use another account</button>
      </main>
    )
  }
  return <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="admin" />
}

export default App
