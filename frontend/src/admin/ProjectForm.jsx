import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'

const MAX_MB = 5
const EMPTY = { title: '', summary: '', description: '', category: '', client: '', project_url: '', is_published: false }

function checkImage(file) {
  if (!file.type.startsWith('image/')) return 'Please choose an image file.'
  if (file.size > MAX_MB * 1024 * 1024) return `Image must be ${MAX_MB} MB or smaller.`
  return ''
}

export default function ProjectForm() {
  const { slug } = useParams()
  const editing = !!slug
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [categories, setCategories] = useState([])
  const [cover, setCover] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [gallery, setGallery] = useState([])
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/categories/').then(setCategories)
    if (!editing) return
    api(`/projects/${slug}/`, { auth: true })
      .then((p) => {
        setForm({
          title: p.title, summary: p.summary, description: p.description, category: p.category,
          client: p.client, project_url: p.project_url, is_published: p.is_published,
        })
        setCoverPreview(p.cover_image)
        setGallery(p.gallery)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [slug, editing])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  function pickCover(e) {
    const file = e.target.files[0]
    if (!file) return
    const problem = checkImage(file)
    if (problem) { setError(problem); e.target.value = ''; return }
    setError('')
    setCover(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!editing && !cover) { setError('A cover image is required.'); return }
    if (!form.category) { setError('Please choose a category.'); return }
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => body.append(k, v))
    if (cover) body.append('cover_image', cover)
    setSaving(true)
    try {
      await api(editing ? `/projects/${slug}/` : '/projects/', {
        method: editing ? 'PATCH' : 'POST', body, auth: true,
      })
      navigate('/admin')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  async function addGallery(e) {
    const files = [...e.target.files]
    e.target.value = ''
    for (const file of files) {
      const problem = checkImage(file)
      if (problem) { setError(`${file.name}: ${problem}`); continue }
      const body = new FormData()
      body.append('image', file)
      try {
        const img = await api(`/projects/${slug}/gallery/`, { method: 'POST', body, auth: true })
        setGallery((g) => [...g, img])
        setError('')
      } catch (err) { setError(err.message) }
    }
  }

  async function removeGallery(img) {
    try {
      await api(`/projects/${slug}/gallery/${img.id}/`, { method: 'DELETE', auth: true })
      setGallery((g) => g.filter((x) => x.id !== img.id))
    } catch (err) { setError(err.message) }
  }

  if (loading) return <div className="center-screen">Loading…</div>

  return (
    <div className="admin">
      <header className="admin__bar">
        <div className="container admin__bar-inner">
          <Link to="/admin" className="btn btn--small btn--ghost">← Back to dashboard</Link>
        </div>
      </header>
      <main className="container admin__main admin__main--narrow">
        <h1>{editing ? 'Edit project' : 'New project'}</h1>
        <form className="card form" onSubmit={submit}>
          <label>Title<input required maxLength={160} value={form.title} onChange={set('title')} /></label>
          <label>Short summary <small>(shown on cards, max 300 characters)</small>
            <input required maxLength={300} value={form.summary} onChange={set('summary')} /></label>
          <div className="form__row">
            <label>Category
              <select required value={form.category} onChange={set('category')}>
                <option value="">Select…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {categories.length === 0 && <small>Add a category from the dashboard first.</small>}
            </label>
            <label>Client <small>(optional)</small><input maxLength={120} value={form.client} onChange={set('client')} /></label>
          </div>
          <label>Project URL <small>(optional)</small>
            <input type="url" placeholder="https://" value={form.project_url} onChange={set('project_url')} /></label>
          <label>Case study description <small>(blank line = new paragraph)</small>
            <textarea required rows={10} value={form.description} onChange={set('description')} /></label>

          <div>
            <span className="label">Cover image {editing ? '' : '*'}</span>
            <input type="file" accept="image/*" onChange={pickCover} />
            {coverPreview && <img className="preview" src={coverPreview} alt="Cover preview" />}
          </div>

          {editing ? (
            <div>
              <span className="label">Gallery images</span>
              <input type="file" accept="image/*" multiple onChange={addGallery} />
              <div className="thumbs">
                {gallery.map((g) => (
                  <div key={g.id} className="thumb">
                    <img src={g.image} alt="" />
                    <button type="button" aria-label="Remove image" onClick={() => removeGallery(g)}>×</button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted">You can add gallery images after saving the project.</p>
          )}

          <label className="check">
            <input type="checkbox" checked={form.is_published} onChange={set('is_published')} />
            Publish on the public website
          </label>

          {error && <p className="note note--err" role="alert">{error}</p>}
          <div className="form__actions">
            <button className="btn btn--green" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create project'}</button>
            <Link to="/admin" className="btn btn--ghost">Cancel</Link>
          </div>
        </form>
      </main>
    </div>
  )
}
