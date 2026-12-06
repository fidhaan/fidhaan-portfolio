import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import PasswordInput from '../components/PasswordInput'
import { useSite } from '../site'

export default function Login() {
  const site = useSite()
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/admin" replace />

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(form.username, form.password)
      navigate(location.state?.from || '/admin', { replace: true })
    } catch (err) {
      setError(err.status === 401 ? 'Invalid username or password.'
        : err.status === 429 ? 'Too many attempts. Please wait a minute.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="card login__card" onSubmit={submit}>
        <Link to="/" className="logo">
          {site?.logo_url
            ? <img src={site.logo_url} alt="" className="logo__img" />
            : <span className="logo__mark" />}
          {site?.brand_name ?? 'Fidhaan'}
        </Link>
        <h1>Admin sign in</h1>
        <p className="muted">Authorized administrators only.</p>
        <label>Username
          <input required autoFocus autoComplete="username" value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label>Password
          <PasswordInput required autoComplete="current-password" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <p className="note note--err" role="alert">{error}</p>}
        <button className="btn btn--green" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link to="/" className="muted login__back">← Back to website</Link>
      </form>
    </div>
  )
}
