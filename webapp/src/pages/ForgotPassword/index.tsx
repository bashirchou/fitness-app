import { useState, type FormEvent } from 'react'
import { useData } from '../../data/context'
import { Button, Field, Screen } from '../../components/UIComponent/UI'
import './style.scss'

export function ForgotPassword() {
  const { forgotPassword } = useData()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email')
    setBusy(true)
    try {
      setNotice(await forgotPassword(email))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return <Screen title="Forgot password" back><form className="auth-form" onSubmit={submit}>
    <Field aria-label="Email" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
    {error && <p className="form-error">{error}</p>}
    {notice && <p className="form-note">{notice}</p>}
    <Button variant="light" type="submit" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</Button>
  </form></Screen>
}
