import { useEffect, useState } from 'react'
import { api } from '../api'
import { updateSite } from '../site'

const FIELDS = [
  { name: 'brand_name', label: 'Name in the top-left logo', hint: 'e.g. Fidhaan', maxLength: 40, required: true },
  { name: 'footer_name', label: 'Name in the footer', hint: 'shown as © year Your Name', maxLength: 80, required: true },
  { name: 'hero_eyebrow', label: 'Small title above the heading', hint: 'e.g. Full-stack web developer', maxLength: 80, required: true },
  { name: 'hero_greeting', label: 'Heading, first line', hint: "e.g. Hi, I'm Your Name", maxLength: 120, required: true },
  { name: 'hero_headline', label: 'Heading, second line', hint: 'e.g. I build', maxLength: 80, required: true },
  { name: 'hero_highlight', label: 'Heading, coloured part', hint: 'e.g. modern web experiences.', maxLength: 80 },
  { name: 'hero_lead', label: 'Short intro under the heading', maxLength: 300, textarea: true, rows: 3 },
  { name: 'about_text', label: 'About me text', hint: 'leave an empty line between paragraphs', textarea: true, rows: 9 },
]

export default function SiteTab({ flash }) {
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api('/site/').then(setForm).catch((e) => flash(e.message, true))
  }, [flash])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
        const saved = await api('/site/', { method: 'PATCH', auth: true, body: form })
        setForm(saved)
        updateSite(saved)
      flash('Home page text saved.')
    } catch (err) { flash(err.message, true) }
    finally { setSaving(false) }
  }

  if (!form) return <p className="muted">Loading…</p>
  return (
    <form className="card form profile" onSubmit={save}>
      <strong>Home page text</strong>
      <p className="muted">These texts appear in the top section and the About section of your website.</p>
      {FIELDS.map((f) => (
        <label key={f.name}>
          <span>{f.label} {f.hint && <small>({f.hint})</small>}</span>
          {f.textarea ? (
            <textarea rows={f.rows} maxLength={f.maxLength} value={form[f.name]}
              onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
          ) : (
            <input required={f.required} maxLength={f.maxLength} value={form[f.name]}
              onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
          )}
        </label>
      ))}
      <div className="form__actions">
        <button className="btn btn--green" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  )
}