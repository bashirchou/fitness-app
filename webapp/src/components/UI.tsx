import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../data/context'
import linkedInIcon from '../assets/linkedin-icon-2.svg'
import informationIcon from '../assets/information.svg'

export function Screen({
  title,
  back,
  action,
  children,
  linkedin = false,
  information = true,
  profileCard = true,
  fallback = '/',
}: {
  title: string
  back?: boolean
  action?: ReactNode
  children: ReactNode
  linkedin?: boolean
  information?: boolean
  profileCard?: boolean
  fallback?: string
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { session } = useData()

  const handleBack = () => {
    const routerHistoryIndex = window.history.state?.idx
    if (typeof routerHistoryIndex === 'number' && routerHistoryIndex > 0) {
      navigate(-1)
      return
    }

    const parentOverrides: Record<string, string> = {
      '/chat': '/messages',
      '/signup': '/login',
      '/forgot-password': '/login',
      '/confirm-email': '/login',
      '/reset-password': '/login',
    }

    const matchedOverride = Object.entries(parentOverrides).find(([route]) =>
      pathname === route || pathname.startsWith(`${route}/`),
    )

    if (matchedOverride) {
      navigate(matchedOverride[1], { replace: true })
      return
    }

    const parentPath = pathname.replace(/\/[^/]+$/, '')
    navigate(parentPath || fallback, { replace: true })
  }

  const showProfileCard = profileCard && !!session

  return <main className={`app-shell${action ? ' has-banner-action' : ''}`}>
    <header className={`top-banner${action ? ' has-banner-action' : ''}`}>
      {back && <button className="back-button" onClick={handleBack} aria-label="Back"><ArrowLeft /></button>}
      <h1>{title}</h1>
      {action && <div className="banner-action">{action}</div>}
    </header>
    <div className="screen-content">{children}</div>
    {showProfileCard && <button
      type="button"
      className="profile-corner-card"
      onClick={() => navigate('/profile')}
      aria-label={`Open ${session?.user.username || 'Profile'} profile`}
    >
      <Avatar uri={session?.user.avatarUri || null} size={44} />
      <span className="profile-corner-copy">
        <strong>{session?.user.username || 'Profile'}</strong>
        <small>{session?.user.email || ''}</small>
      </span>
    </button>}
    {(linkedin || information) && <div className="auth-corner-icons">
      {linkedin && <a href="https://www.linkedin.com/in/labib-bashir-choudhury" target="_blank" rel="noopener noreferrer" aria-label="Open LinkedIn profile">
        <img src={linkedInIcon} alt="LinkedIn" />
      </a>}
      {information && <button type="button" className="auth-info-button" onClick={() => navigate('/information')} aria-label="Open information page">
        <img src={informationIcon} alt="Information" />
      </button>}
    </div>}
  </main>
}

export function Field({ error, ...props }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <div className="field"><input {...props} /><p className="error">{error || ''}</p></div>
}

export function Button({ variant = 'light', className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'light' | 'dark' | 'red' }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

export function Avatar({ uri, size = 72 }: { uri?: string | null; size?: number }) {
  const fallbackSize = Math.max(18, Math.round(size * 0.62))
  return uri
    ? <img className="avatar" src={uri} style={{ width: size, height: size }} alt="" />
    : <div className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: fallbackSize }}><span>◎</span></div>
}

export function formatDate(value: string) { return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) }
