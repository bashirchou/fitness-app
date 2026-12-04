import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useData } from '../data/context'
import { Button, Field, Screen } from '../components/UI'
import linkedIn from '../assets/linkedin-icon-2.svg'
import information from '../assets/information.svg'

export function AuthPage({ signup = false }: { signup?: boolean }) {
  const { login, signup: createAccount, resendConfirmation } = useData()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email')
    if (password.length < (signup ? 6 : 1)) return setError(signup ? 'Password must be at least 6 characters' : 'Password is required')
    setBusy(true)
    try {
      if (signup) {
        setNotice(await createAccount(email, password))
        setPassword('')
      } else {
        await login(email, password)
        navigate('/menu')
      }
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong') }
    finally { setBusy(false) }
  }

  const resend = async () => {
    setError('')
    setNotice('')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your account email first')
    setResendBusy(true)
    try {
      setNotice(await resendConfirmation(email))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setResendBusy(false)
    }
  }

  return <Screen title={signup ? 'Sign up' : 'Login'}><form className="auth-form" onSubmit={submit}>
    <Field aria-label="Email" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
    <Field aria-label="Password" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
    {error && <p className="form-error">{error}</p>}
    {notice && <p className="form-note">{notice}</p>}
    {!signup && <Link className="text-action" to="/forgot-password">Forgot password?</Link>}
    {signup && <button className="text-action" type="button" onClick={resend} disabled={resendBusy || busy}>
      {resendBusy ? 'Sending confirmation...' : 'Resend confirmation email'}
    </button>}
    <button className="text-action" type="button" onClick={() => navigate(signup ? '/login' : '/signup')}>
      {signup ? 'Already have account?' : 'Sign up'}
    </button>
    <Button variant="light" type="submit" disabled={busy}>{busy ? 'Loading...' : signup ? 'Sign up' : 'Login'}</Button>
  </form>
    <div className="auth-corner-icons">
      <a href="https://linkedIn.com/in/labib-bashir-choudhury" target="_blank" rel="noopener noreferrer" aria-label="Open LinkedIn profile">
        <img src={linkedIn} alt="LinkedIn" />
      </a>
      <button type="button" className="auth-info-button" onClick={() => navigate('/information')} aria-label="Open information page">
        <img src={information} alt="Information" />
      </button>
    </div>
    </Screen>
}
