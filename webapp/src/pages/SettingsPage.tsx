import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../data/context'
import { Button, Field, Screen } from '../components/UI'

export function SettingsPage() {
  const { mode, setMode, apiUrl, setApiUrl, api, logout } = useData()
  const navigate = useNavigate()
  const [status, setStatus] = useState('Checking...')
  useEffect(() => { api.health().then((ok) => setStatus(ok ? 'Connected' : 'Unreachable')) }, [api])

  return <Screen title="Settings" back><div className="settings">
    <div className="segmented"><button className={mode === 'db' ? 'active' : ''} onClick={() => setMode('db')}>DATABASE</button><button className={mode === 'mock' ? 'active' : ''} onClick={() => setMode('mock')}>MOCK DATA</button></div>
    {mode === 'db' && <><label>API URL<Field value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} /></label><p className="status">{status}</p></>}
    <Button variant="red" onClick={() => { logout(); navigate('/login') }}>Log out</Button>
  </div></Screen>
}
