import { useState } from 'react'
import { api } from '../api'

export default function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [state, setState] = useState({ status: 'idle', error: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setState({ status: 'sending', error: '' })
    try {
      await api('/contact/', { method: 'POST', body: form })
      setForm({ name: '', email: '', message: '' })
      setState({ status: 'sent', error: '' })
    } catch (err) {
      setState({ status: 'error', error: err.status === 429 ? 'Too many messages. Try again later.' : err.message })
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <label>Name<input required maxLength={100} value={form.name} onChange={set('name')} autoComplete="name" /></label>
      <label>Email<input required type="email" value={form.email} onChange={set('email')} autoComplete="email" /></label>
      <label>Message<textarea required rows={5} maxLength={3000} value={form.message} onChange={set('message')} /></label>
      <button className="btn btn--blue" disabled={state.status === 'sending'}>
        {state.status === 'sending' ? 'Sending…' : 'Send message'}
      </button>
      {state.status === 'sent' && <p className="note note--ok" role="status">Thanks! We'll be in touch soon.</p>}
      {state.status === 'error' && <p className="note note--err" role="alert">{state.error}</p>}
    </form>
  )
}
