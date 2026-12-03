import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Screen } from '../components/UI'
import { useData } from '../data/context'

export function ConfirmEmailPage() {
  const { confirmEmail } = useData()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? 'Confirming your email...' : 'Missing confirmation token')
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    confirmEmail(token)
      .then(() => {
        setStatus('success')
        setMessage('Your email has been confirmed. You can now log in.')
      })
      .catch((e) => {
        setStatus('error')
        setMessage(e instanceof Error ? e.message : 'Could not confirm your email')
      })
  }, [token, confirmEmail])

  return <Screen title="Confirm email" back>
    <div className="auth-form">
      <p className={status === 'error' ? 'form-error' : status === 'success' ? 'form-note' : 'caption'}>{message}</p>
      {status !== 'loading' && <Link to="/login"><Button variant="light">Go to login</Button></Link>}
    </div>
  </Screen>
}
