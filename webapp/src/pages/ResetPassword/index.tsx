import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button, Field, Screen } from '../../components/UIComponent/UI'
import { useData } from '../../data/context'
import './style.scss'

export function ResetPassword() {
  const { resetPassword } = useData()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState(token ? '' : 'Missing reset token')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!token) return
    setError('')
    setNotice('')
    if (password.length < 6) return setError('Password must be at least 6 characters')
    if (password !== confirm) return setError('Passwords do not match')

    setBusy(true)
    try {
      await resetPassword(token, password)
      setNotice('Password reset successful. You can now log in.')
      setPassword('')
      setConfirm('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return <Screen title="Reset password" back>
    <form className="auth-form" onSubmit={submit}>
      <Field aria-label="New password" placeholder="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Field aria-label="Confirm password" placeholder="Confirm password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      {error && <p className="form-error">{error}</p>}
      {notice && <p className="form-note">{notice}</p>}
      <Button variant="light" type="submit" disabled={busy || !token}>{busy ? 'Saving...' : 'Reset password'}</Button>
      {notice && <Link className="text-action" to="/login">Back to login</Link>}
    </form>
  </Screen>
}
