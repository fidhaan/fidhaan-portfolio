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

const MAX_LOGO_BYTES = 5 * 1024 * 1024

export default function SiteTab({ flash }) {
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)

  useEffect(() => {
    api('/site/').then(setForm).catch((e) => flash(e.message, true))
  }, [flash])

  // Local preview of the chosen file; freed when it changes.
  useEffect(() => {
    if (!logoFile) { setLogoPreview(null); return }
    const url = URL.createObjectURL(logoFile)
    setLogoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [logoFile])

  function pickLogo(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { flash('Please choose an image file.', true); e.target.value = ''; return }
    if (file.size > MAX_LOGO_BYTES) { flash('Logo must be 5 MB or smaller.', true); e.target.value = ''; return }
    setLogoFile(file)
    setRemoveLogo(false)
  }

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const body = new FormData()
      FIELDS.forEach((f) => body.append(f.name, form[f.name] ?? ''))
      if (logoFile) body.append('logo', logoFile)
      if (removeLogo && !logoFile) body.append('remove_logo', '1')

      const saved = await api('/site/', { method: 'PATCH', auth: true, body })
      setForm(saved)
      updateSite(saved)
      setLogoFile(null)
      setRemoveLogo(false)
      flash('Home page text saved.')
    } catch (err) { flash(err.message, true) }
    finally { setSaving(false) }
  }

  if (!form) return <p className="muted">Loading…</p>

  const shownLogo = logoPreview || (!removeLogo && form.logo_url) || null

  return (
    <form className="card form profile" onSubmit={save}>
      <strong>Home page text</strong>
      <p className="muted">These texts appear in the top section and the About section of your website.</p>

      <div className="label">
        <span>Logo image <small>(shown next to the name in the top-left; PNG, JPG, WebP or GIF, max 5 MB)</small></span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          {shownLogo
            ? <img src={shownLogo} alt="Logo preview" style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'contain', border: '1px solid var(--border)', background: '#fff' }} />
            : <span className="logo__mark" style={{ width: 44, height: 44, borderRadius: 12 }} />}
          <input type="file" accept="image/*" onChange={pickLogo} />
          {(form.logo_url || logoFile) && !removeLogo && (
            <button type="button" className="btn btn--danger btn--small"
              onClick={() => { setLogoFile(null); setRemoveLogo(Boolean(form.logo_url)) }}>
              {logoFile ? 'Cancel new logo' : 'Remove logo'}
            </button>
          )}
        </div>
        {!shownLogo && <small>No logo uploaded, so the default purple square is shown.</small>}
      </div>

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