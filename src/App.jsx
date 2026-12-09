import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { apiRequest } from './api'
import LanguageControl from './components/LanguageControl'
import { getSavedLanguage, observeDocumentTranslations, saveLanguage, translateDocument } from './i18n'
import './App.css'

const AuthPage = lazy(() => import('./pages/AuthPage'))
const OwnerApp = lazy(() => import('./pages/OwnerApp'))
const PlatformAdmin = lazy(() => import('./pages/PlatformAdmin'))
const Storefront = lazy(() => import('./pages/Storefront'))
const LandingPage = lazy(() => import('./pages/LandingPage'))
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

  if (loading) return <main className="loading-view"><LanguageControl language={language} onChange={changeLanguage} />Connecting to restaurant platform…</main>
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
        <Suspense fallback={<main className="loading-view">Loading FoodWell…</main>}>
          <Routes>
            <Route path="/admin" element={<AdminEntry user={user} adminExists={adminExists} setAdminExists={setAdminExists} request={request} setUser={setUser} setCsrfToken={setCsrfToken} logout={logout} cloudflareRuntime={cloudflareRuntime} language={language} onChangeLanguage={changeLanguage} />} />
            <Route path="/store/:slug" element={<Storefront request={request} language={language} onChangeLanguage={changeLanguage} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    )
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<main className="loading-view">Loading FoodWell…</main>}>
        <Routes>
          <Route path="/store/:slug" element={<Storefront request={request} language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/login" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="login" language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/signup" element={user ? <HomeRedirect user={user} /> : <AuthPage request={request} setUser={setUser} setCsrfToken={setCsrfToken} cloudflareRuntime={cloudflareRuntime} mode="signup" language={language} onChangeLanguage={changeLanguage} />} />
          <Route path="/staff" element={<StaffPortal request={request} setCsrfToken={setCsrfToken} language={language} onChangeLanguage={changeLanguage} />} />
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

function HomeRedirect({ user }) {
  if (user.role === 'platform_admin') return <PlatformAdminRedirect />
  return <Navigate to="/owner" replace />
}

function PlatformAdminRedirect() {
  useEffect(() => { window.location.replace('/#/admin') }, [])
  return <main className="loading-view">Opening platform administration…</main>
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
