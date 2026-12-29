import './style.scss'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/context'
import { Button, Field, Screen } from '../../components/UIComponent/UI'
import { LoadingComponent } from '../../components/LoadingComponent'

export function Settings() {
  const { apiUrl, setApiUrl, api, logout } = useData()
  const navigate = useNavigate()
  const [status, setStatus] = useState('Checking...')
  const [statusLoading, setStatusLoading] = useState(true)
  useEffect(() => {
    setStatusLoading(true)
    api.health()
      .then((ok) => setStatus(ok ? 'Connected' : 'Unreachable'))
      .finally(() => setStatusLoading(false))
  }, [api])

  return <Screen title="Settings" back><div className="settings">
    <label>API URL<Field value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} /></label>
    {statusLoading ? <LoadingComponent message="Checking API connection..." /> : <p className="status">{status}</p>}
    <Button variant="red" onClick={() => { logout(); navigate('/login') }}>Log out</Button>
  </div></Screen>
}
