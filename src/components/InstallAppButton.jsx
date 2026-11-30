import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showHelp, setShowHelp] = useState(false)
  const [installed, setInstalled] = useState(() => (
    window.matchMedia('(display-mode: standalone)').matches || Boolean(navigator.standalone)
  ))

  useEffect(() => {
    const handleInstallPrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
      setShowHelp(false)
    }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const install = async () => {
    if (!installPrompt) {
      setShowHelp((visible) => !visible)
      return
    }
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  if (installed) return null

  return (
    <div className="pwa-install-control">
      {showHelp && <div className="pwa-install-help" role="status">
        <button className="pwa-help-close" onClick={() => setShowHelp(false)} aria-label="Close install instructions"><X size={15} /></button>
        <strong>Install Foodwell</strong>
        <p>On Android or desktop, use your browser menu and choose “Install app” or “Add to Home screen”. On iPhone, tap Share, then “Add to Home Screen”.</p>
      </div>}
      <button className="pwa-install-button" onClick={install}><Download size={17} /> Install app</button>
    </div>
  )
}
