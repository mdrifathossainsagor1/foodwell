import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { createPasswordCredential, derivePasswordProof } from '../passwordProof'

export default function AuthPage({ request, setUser, setCsrfToken, setAdminExists, cloudflareRuntime, mode, language, onChangeLanguage }) {
  const [signup, setSignup] = useState(mode === 'signup')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [locationBusy, setLocationBusy] = useState(false)
  const navigate = useNavigate()
  const isAdminLogin = mode === 'admin'
  const isAdminSetup = mode === 'admin-setup'
  const divisions = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Barishal', 'Sylhet', 'Rangpur', 'Mymensingh']
  const districtsByDivision = {
    Dhaka: ['Dhaka', 'Gazipur', 'Narayanganj', 'Tangail', 'Manikganj', 'Munshiganj'],
    Chattogram: ['Chattogram', 'Coxs Bazar', 'Cumilla', 'Feni', 'Noakhali'],
    Rajshahi: ['Rajshahi', 'Bogura', 'Pabna', 'Natore'],
    Khulna: ['Khulna', 'Jashore', 'Kushtia', 'Satkhira'],
    Barishal: ['Barishal', 'Bhola', 'Patuakhali'],
    Sylhet: ['Sylhet', 'Moulvibazar', 'Habiganj'],
    Rangpur: ['Rangpur', 'Dinajpur', 'Gaibandha'],
    Mymensingh: ['Mymensingh', 'Jamalpur', 'Netrokona'],
  }

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not supported by this browser.')
      return
    }
    setLocationBusy(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latInput = document.querySelector('[name="latitude"]')
        const lngInput = document.querySelector('[name="longitude"]')
        if (latInput) latInput.value = position.coords.latitude
        if (lngInput) lngInput.value = position.coords.longitude
        setLocationBusy(false)
      },
      () => {
        setError('Location permission was not granted. You can enter the address manually.')
        setLocationBusy(false)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form.entries())
    if (signup) {
      const params = new URLSearchParams(window.location.search)
      body.planId = params.get('plan') || 'free'
      body.billingCycle = params.get('billing') || 'monthly'
    }
    if (isAdminSetup && body.password !== body.confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    delete body.confirmPassword
    setBusy(true)
    try {
      const path = isAdminSetup ? '/api/auth/admin/bootstrap' : `/api/auth/${signup ? 'signup' : 'login'}`
      if (cloudflareRuntime) {
        const password = body.password
        let credential
        if (signup || isAdminSetup) {
          credential = await createPasswordCredential(password)
        } else {
          const { salt } = await request(`/api/auth/credential?email=${encodeURIComponent(body.email)}`)
          credential = { passwordSalt: salt, passwordProof: await derivePasswordProof(password, salt) }
        }
        body.passwordLength = password.length
        body.passwordSalt = credential.passwordSalt
        body.passwordProof = credential.passwordProof
        delete body.password
      }
      const result = await request(path, {
        method: 'POST',
        body,
      })
      setCsrfToken(result.csrfToken)
      if (isAdminSetup) setAdminExists(true)
      setUser(result.user)
      navigate(isAdminLogin || isAdminSetup ? '/admin' : result.user.role === 'platform_admin' ? '/#/admin' : '/owner')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-hero">
        <div className="auth-topbar">
          <div className="auth-brand"><BrandLogo className="auth-brand-logo" /><strong>Foodwell</strong></div>
          <LanguageControl language={language} onChange={onChangeLanguage} compact dark />
        </div>
        <div className="auth-hero-copy">
          <span className="eyebrow">RESTAURANT COMMERCE PLATFORM</span>
          <h1>Your restaurant.<br />Your own online store.</h1>
          <p>Manage your menu, take customer orders, and run your restaurant from one simple workspace.</p>
        </div>
        <div className="auth-hero-foot">Restaurant operations · Online ordering · Subscription management</div>
      </section>

      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">{isAdminSetup ? 'FIRST-TIME SETUP' : isAdminLogin ? 'PLATFORM ADMINISTRATOR' : signup ? 'GET STARTED' : 'WELCOME BACK'}</span>
          <h2>{isAdminSetup ? 'Create the platform administrator' : isAdminLogin ? 'Platform administrator sign in' : signup ? 'Create your restaurant account' : 'Sign in to your account'}</h2>
          <p className="auth-subtitle">{isAdminSetup ? 'This is a one-time setup. Only one platform administrator can be created.' : isAdminLogin ? 'Sign in with the single platform administrator account.' : signup ? 'Your store is created after signup. An admin will review your monthly subscription.' : 'Enter your account details to continue.'}</p>

          {isAdminSetup && (
            <>
              <label>Administrator name<input name="fullName" autoComplete="name" required maxLength="100" placeholder="Your name" /></label>
              <label>Administrator email<input name="email" type="email" autoComplete="email" required maxLength="254" placeholder="admin@example.com" /></label>
              <label>Password<input name="password" type="password" autoComplete="new-password" required minLength="16" maxLength="128" placeholder="At least 16 characters" /></label>
              <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required minLength="16" maxLength="128" /></label>
            </>
          )}
          {signup && !isAdminSetup && (
            <>
              <label>Full name<input name="fullName" autoComplete="name" required maxLength="100" placeholder="Your name" /></label>
              <label>Restaurant name<input name="restaurantName" required maxLength="100" placeholder="Example: Green Garden Cafe" /></label>
              <div className="form-columns">
                <label>Phone<input name="phone" autoComplete="tel" maxLength="40" placeholder="+880..." /></label>
                <label>Email<input name="email" type="email" autoComplete="email" required maxLength="254" placeholder="you@example.com" /></label>
              </div>
              <label>Referral code (optional)<input name="referralCode" autoComplete="off" maxLength="32" placeholder="Enter a referral code" /></label>
              <div className="form-columns">
                <label>Division<select name="division" required value={division} onChange={(event) => { setDivision(event.target.value); setDistrict('') }}><option value="" disabled>Select division</option>{divisions.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>District<select name="district" required value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!division}><option value="" disabled>Select district</option>{(districtsByDivision[division] || []).map((item) => <option key={item}>{item}</option>)}</select></label>
              </div>
              <label>Area / Thana<input name="area" required maxLength="120" placeholder="Example: Mirpur / Panchlaish" /></label>
              <label>Detailed location / address<textarea name="detailLocation" rows="2" maxLength="500" placeholder="House, road, landmark or shop address" /></label>
              <input type="hidden" name="latitude" />
              <input type="hidden" name="longitude" />
              <button type="button" className="secondary-button full-button" onClick={getCurrentLocation} disabled={locationBusy}>
                {locationBusy ? 'Getting your location...' : 'Use my current location'}
              </button>
              <label className="terms-check"><input type="checkbox" name="termsAccepted" value="true" required /> I agree to the Terms and Conditions, Privacy Policy and Refund Policy.</label>
            </>
          )}
          {!signup && !isAdminSetup && <label>Email<input name="email" type="email" autoComplete="email" required maxLength="254" placeholder="you@example.com" /></label>}
          {!isAdminSetup && <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 12 : 1} maxLength="128" placeholder={signup ? 'At least 12 characters' : 'Your password'} /></label>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button full-button" type="submit" disabled={busy}>
            {busy ? 'Please wait...' : isAdminSetup ? 'Create first administrator' : signup ? 'Create restaurant account' : 'Sign in'} <ArrowRight size={17} />
          </button>
          {!isAdminLogin && !isAdminSetup && <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New to Foodwell?'}{' '}
            <button type="button" onClick={() => { setSignup(!signup); setError('') }}>
              {signup ? 'Sign in' : 'Create an account'}
            </button>
          </p>}
          {isAdminSetup && <p className="admin-setup-note">After this account is created, new administrator registration closes. You can change this password later from the admin Security page.</p>}
        </form>
      </section>
    </main>
  )
}
