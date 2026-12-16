import { useNavigate } from 'react-router-dom'
import { demoRequest } from '../demoApi'
import OwnerApp from './OwnerApp'
import Storefront from './Storefront'

export function DemoWorkspace() {
  const navigate = useNavigate()
  return <OwnerApp
    request={demoRequest}
    user={{ name: 'Demo Store Owner', role: 'owner' }}
    onLogout={() => navigate('/for-store-owners')}
    isDemo
  />
}

export function DemoStorefront({ language, onChangeLanguage }) {
  return <Storefront
    request={demoRequest}
    language={language}
    onChangeLanguage={onChangeLanguage}
    isDemo
    slugOverride="green-spoon-demo"
  />
}
