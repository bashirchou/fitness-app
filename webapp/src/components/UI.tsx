import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function Screen({ title, back, action, children }: { title: string; back?: boolean; action?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate()
  return <main className="app-shell">
    <header className="top-banner">
      {back && <button className="back-button" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft /></button>}
      <h1>{title}</h1>
      {action && <div className="banner-action">{action}</div>}
    </header>
    <div className="screen-content">{children}</div>
  </main>
}

export function Field({ error, ...props }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <div className="field"><input {...props} /><p className="error">{error || ''}</p></div>
}

export function Button({ variant = 'light', className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'light' | 'dark' | 'red' }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

export function Avatar({ uri, size = 72 }: { uri?: string | null; size?: number }) {
  return uri ? <img className="avatar" src={uri} style={{ width: size, height: size }} alt="" /> : <div className="avatar avatar-fallback" style={{ width: size, height: size }}><span>◎</span></div>
}

export function formatDate(value: string) { return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) }
