import { useState } from 'react'
import { api, tokens } from '../api'
import { useAuth } from '../auth'
import PasswordInput from '../components/PasswordInput'

export default function ProfileTab({ flash }) {
  const { user, setUser } = useAuth()

  const fromUser = (u) => ({
    name: u.name || '', username: u.username, email: u.email || '',
    new_password: '', confirm: '',
  })
  const [form, setForm] = useState(fromUser(user))
  const [step, setStep] = useState('form') // 'form' -> 'code'
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const nameChanged = form.name.trim() !== (user.name || '')
  // Username, email and password changes need the current password and an OTP.
  const needsCode = form.username.trim() !== user.username
    || form.email.trim().toLowerCase() !== (user.email || '').toLowerCase()
    || !!form.new_password

  async function requestCode() {
    const body = {
      username: form.username,
      email: form.email, new_password: form.new_password,
    }
    const res = await api('/auth/profile/request-otp/', { method: 'POST', auth: true, body })
    setSentTo(res.sent_to); setCode(''); setStep('code')
    flash(`Code sent to ${res.sent_to}.`)
  }

  async function save(e) {
    e.preventDefault()
    if (!nameChanged && !needsCode) return flash('Nothing to change.', true)
    if (form.new_password && form.new_password !== form.confirm) return flash('The two new passwords do not match.', true)
    setBusy(true)
    try {
      if (nameChanged) {
        // The name is saved straight away, no code needed.
        setUser(await api('/auth/profile/', { method: 'PATCH', auth: true, body: { name: form.name } }))
        if (!needsCode) flash('Name updated.')
      }
      if (needsCode) await requestCode()
    } catch (err) { flash(err.message, true) }
    finally { setBusy(false) }
  }

  async function resend() {
    setBusy(true)
    try { await requestCode() } catch (err) { flash(err.message, true) } finally { setBusy(false) }
  }

  async function verify(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api('/auth/profile/verify-otp/', { method: 'POST', auth: true, body: { code } })
      if (res.tokens) tokens.set(res.tokens) // password changed: other sessions were signed out, this one continues
      setUser(res.profile)
      setForm(fromUser(res.profile))
      setStep('form')
      flash('Your account details were updated.')
    } catch (err) { flash(err.message, true) }
    finally { setBusy(false) }
  }

  if (step === 'code') {
    return (
      <form className="card form profile" onSubmit={verify}>
        <strong>Enter the verification code</strong>
        <p className="muted">We sent a 6-digit code to <b>{sentTo}</b>. It expires in 10 minutes.</p>
        <input className="otp-input" required inputMode="numeric" autoComplete="one-time-code" maxLength={6}
          pattern="\d{6}" placeholder="••••••" autoFocus value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        <div className="form__actions">
          <button className="btn btn--green" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Verify & save'}</button>
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={resend}>Resend code</button>
          <button type="button" className="btn btn--ghost" onClick={() => setStep('form')}>Back</button>
        </div>
      </form>
    )
  }

  return (
    <form className="card form profile" onSubmit={save}>
      <strong>Login details</strong>
      <div className="profile__grid">
        <label>Name
          <input required maxLength={150} value={form.name} onChange={set('name')} />
        </label>
        <label>Username
          <input required autoComplete="username" value={form.username} onChange={set('username')} />
        </label>
        <label>Email
          <input type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label>New password <small>(leave empty to keep the current one)</small>
          <PasswordInput autoComplete="new-password" value={form.new_password} onChange={set('new_password')} />
        </label>
        {form.new_password && (
          <label>Confirm new password
            <PasswordInput autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </label>
        )}
        
      </div>
      
      <div className="form__actions">
        <button className="btn btn--green" disabled={busy}>
          {busy ? 'Saving…' : needsCode ? 'Save & send code' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}