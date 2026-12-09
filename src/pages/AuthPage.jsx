import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import BrandLogo from '../components/BrandLogo'
import LanguageControl from '../components/LanguageControl'
import { createPasswordCredential, derivePasswordProof } from '../passwordProof'
import { divisions, districtsByDivision, reverseGeocodeBangladesh } from '../locationData'

export default function AuthPage({ request, setUser, setCsrfToken, setAdminExists, cloudflareRuntime, mode, language, onChangeLanguage }) {
  const [signup, setSignup] = useState(mode === 'signup')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [locationBusy, setLocationBusy] = useState(false)
  const [area, setArea] = useState('')
  const [areaSuggestions, setAreaSuggestions] = useState({ key: '', areas: [] })
  const [areaLoadError, setAreaLoadError] = useState('')
  const [detailLocation, setDetailLocation] = useState('')
  const [coordinates, setCoordinates] = useState({ latitude: '', longitude: '' })
  const [availablePlans, setAvailablePlans] = useState([])
  const [planLoadError, setPlanLoadError] = useState('')
  const navigate = useNavigate()
  const isAdminLogin = mode === 'admin'
  const isAdminSetup = mode === 'admin-setup'
  const signupParams = new URLSearchParams(window.location.search)
  const chosenPlanId = signupParams.get('plan') || 'free'
  const billingCycle = signupParams.get('billing') === 'yearly' ? 'yearly' : 'monthly'
  const chosenPlan = availablePlans.find((plan) => plan.id === chosenPlanId)

  useEffect(() => {
    if (!signup || isAdminSetup) return undefined
    let active = true
    request('/api/public/plans')
      .then(({ plans: items }) => { if (active) setAvailablePlans(items || []) })
      .catch((loadError) => { if (active) setPlanLoadError(loadError.message) })
    return () => { active = false }
  }, [request, signup, isAdminSetup])

  useEffect(() => {
    if (!signup || !division || !district) return undefined
    let active = true
    const key = `${division}|${district}`
    const params = new URLSearchParams({ division, district })
    request(`/api/public/areas?${params}`)
      .then(({ areas: items }) => {
        if (active) {
          setAreaSuggestions({ key, areas: items || [] })
          setAreaLoadError('')
        }
      })
      .catch((loadError) => { if (active) setAreaLoadError(loadError.message) })
    return () => { active = false }
  }, [request, signup, division, district])

  const areaOptions = areaSuggestions.key === `${division}|${district}` ? areaSuggestions.areas : []

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not supported by this browser.')
      return
    }
    setLocationBusy(true)
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude, longitude } = position.coords
      setCoordinates({ latitude: String(latitude), longitude: String(longitude) })
      try {
        const result = await reverseGeocodeBangladesh(latitude, longitude)
        if (result.division) {
          setDivision(result.division)
          setDistrict(result.district)
          setArea(result.area)
          setDetailLocation(result.detailLocation)
        } else {
          setError('We saved your coordinates, but could not identify the area. Please select division, district and area manually.')
        }
      } catch (locationError) {
        setError(locationError.message)
      } finally {
        setLocationBusy(false)
      }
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
      const selectedPlan = new URLSearchParams(window.location.search).get('plan')
      const billing = new URLSearchParams(window.location.search).get('billing')
      const paidPlan = signup && selectedPlan && selectedPlan !== 'free'
      navigate(isAdminLogin || isAdminSetup ? '/admin' : result.user.role === 'platform_admin' ? '/#/admin' : paidPlan
        ? `/owner?setup=subscription&months=${billing === 'yearly' ? '12' : '1'}`
        : '/owner')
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
          <div className="auth-brand"><BrandLogo className="auth-brand-logo" /><strong>FoodWell</strong></div>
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
              <div className="selected-signup-plan"><strong>{chosenPlan?.name || `Plan: ${chosenPlanId}`}</strong><span>{chosenPlan
                ? Number(chosenPlan.monthly_price) === 0
                  ? language === 'bn' ? 'ফ্রি · সঙ্গে সঙ্গে চালু হবে' : 'Free · activation is immediate'
                  : language === 'bn'
                    ? `৳${Number(chosenPlan.monthly_price).toLocaleString('bn-BD')} / মাস · ৳${(Number(chosenPlan.monthly_price) * (billingCycle === 'yearly' ? 10 : 1)).toLocaleString('bn-BD')} ${billingCycle === 'yearly' ? '/ বছর (২ মাস ফ্রি)' : 'প্রথম মাসের জন্য'}`
                    : `৳${Number(chosenPlan.monthly_price).toLocaleString('en-BD')} / month · ৳${(Number(chosenPlan.monthly_price) * (billingCycle === 'yearly' ? 10 : 1)).toLocaleString('en-BD')} ${billingCycle === 'yearly' ? '/ year (2 months free)' : 'for first month'}`
                : language === 'bn' ? 'নির্বাচিত প্ল্যানটি এই স্টোরে যুক্ত হবে।' : 'Your selected plan will be applied to this store.'}</span>{planLoadError && <small role="alert">{planLoadError}</small>}</div>
              {chosenPlan && Number(chosenPlan.monthly_price) > 0 && <small className="selected-billing-cycle">{language === 'bn'
                ? `নির্বাচিত বিলিং: ${billingCycle === 'yearly' ? 'বার্ষিক' : 'মাসিক'}`
                : `Selected billing: ${billingCycle}`}</small>}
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
              <label>Area / Thana<input name="area" list="signup-area-options" required maxLength="120" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Choose a listed area or type yours" /></label>
              <datalist id="signup-area-options">{areaOptions.map((item) => <option value={item} key={item} />)}</datalist>
              {areaLoadError && division && district && <small className="form-error" role="alert">{areaLoadError}. You can still enter the area manually.</small>}
              <label>Detailed location / address<textarea name="detailLocation" rows="2" maxLength="500" value={detailLocation} onChange={(event) => setDetailLocation(event.target.value)} placeholder="House, road, landmark or shop address" /></label>
              <input type="hidden" name="latitude" value={coordinates.latitude} />
              <input type="hidden" name="longitude" value={coordinates.longitude} />
              <button type="button" className="secondary-button full-button" onClick={getCurrentLocation} disabled={locationBusy}>
                {locationBusy ? 'Getting your location...' : 'Use my current location'}
              </button>
              <small>Location permission is optional. If you choose auto-fill, approximate coordinates are sent to OpenStreetMap to look up your address.</small>
              <label className="terms-check"><input type="checkbox" name="termsAccepted" value="true" required /> I agree to the <a href="/terms" target="_blank" rel="noreferrer">Terms and Conditions</a>, <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a> and <a href="/refund" target="_blank" rel="noreferrer">Refund Policy</a>.</label>
            </>
          )}
          {!signup && !isAdminSetup && <label>Email<input name="email" type="email" autoComplete="email" required maxLength="254" placeholder="you@example.com" /></label>}
          {!isAdminSetup && <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 12 : 1} maxLength="128" placeholder={signup ? 'At least 12 characters' : 'Your password'} /></label>}
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button full-button" type="submit" disabled={busy}>
            {busy ? 'Please wait...' : isAdminSetup ? 'Create first administrator' : signup ? 'Create restaurant account' : 'Sign in'} <ArrowRight size={17} />
          </button>
          {!isAdminLogin && !isAdminSetup && <p className="auth-switch">
            {signup ? 'Already have an account?' : 'New to FoodWell?'}{' '}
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
