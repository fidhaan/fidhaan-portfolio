import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import ProfileTab from './ProfileTab'
import SiteTab from './SiteTab'
import { useSite } from '../site'

function SearchBox({ value, onChange, placeholder }) {
  return (
    <input className="search" type="search" placeholder={placeholder} value={value}
      onChange={(e) => onChange(e.target.value)} aria-label={placeholder} />
  )
}

/** Table with a search bar and pagination. `searchText(row)` returns the text the search looks at. */
function DataTable({ rows, columns, searchText, placeholder, empty = 'Nothing here yet.', pageSize = 8 }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const q = query.trim().toLowerCase()
  const filtered = q ? rows.filter((r) => searchText(r).toLowerCase().includes(q)) : rows
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize)

  return (
    <>
      <SearchBox value={query} onChange={(v) => { setQuery(v); setPage(1) }} placeholder={placeholder} />
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>{columns.map((c) => <th key={c.header}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id}>{columns.map((c) => <td key={c.header} className={c.className}>{c.render(r)}</td>)}</tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan={columns.length} className="table__empty muted">{q ? 'No results found.' : empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > pageSize && (
        <div className="pager">
          <span className="muted">
            Showing {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, filtered.length)} of {filtered.length}
          </span>
          <div className="pager__buttons">
            <button className="btn btn--small btn--ghost" disabled={current === 1} onClick={() => setPage(current - 1)}>← Prev</button>
            <span className="pager__page">Page {current} of {pages}</span>
            <button className="btn btn--small btn--ghost" disabled={current === pages} onClick={() => setPage(current + 1)}>Next →</button>
          </div>
        </div>
      )}
    </>
  )
}

function ProjectsTab({ flash }) {
  const [projects, setProjects] = useState(null)
  const [filter, setFilter] = useState('all')

  const load = useCallback(() => {
    api('/projects/?all=1', { auth: true }).then(setProjects).catch((e) => flash(e.message, true))
  }, [flash])
  useEffect(load, [load])

  async function toggle(p) {
    try {
      const updated = await api(`/projects/${p.slug}/toggle_publish/`, { method: 'POST', auth: true })
      setProjects((list) => list.map((x) => (x.id === p.id ? { ...x, is_published: updated.is_published } : x)))
      flash(updated.is_published ? `"${p.title}" is now live.` : `"${p.title}" was unpublished.`)
    } catch (e) { flash(e.message, true) }
  }

  async function remove(p) {
    if (!window.confirm(`Delete "${p.title}" permanently? This cannot be undone.`)) return
    try {
      await api(`/projects/${p.slug}/`, { method: 'DELETE', auth: true })
      setProjects((list) => list.filter((x) => x.id !== p.id))
      flash(`"${p.title}" deleted.`)
    } catch (e) { flash(e.message, true) }
  }

  if (!projects) return <p className="muted">Loading projects…</p>
  const shown = projects.filter((p) => filter === 'all' || (filter === 'live') === p.is_published)

  return (
    <>
      <div className="toolbar">
        <div className="filters">
          {[['all', 'All'], ['live', 'Published'], ['draft', 'Drafts']].map(([k, label]) => (
            <button key={k} className={`chip ${filter === k ? 'chip--on' : ''}`} onClick={() => setFilter(k)}>
              {label} ({k === 'all' ? projects.length : projects.filter((p) => (k === 'live') === p.is_published).length})
            </button>
          ))}
        </div>
        <Link className="btn btn--green" to="/admin/projects/new">+ New project</Link>
      </div>
      <DataTable
        rows={shown}
        searchText={(p) => `${p.title} ${p.category_name}`}
        placeholder="Search by title or category…"
        columns={[
          { header: 'Cover', render: (p) => <img className="table__img" src={p.cover_image} alt="" /> },
          { header: 'Title', render: (p) => <strong>{p.title}</strong> },
          { header: 'Category', render: (p) => <span className="muted">{p.category_name}</span> },
          { header: 'Status', render: (p) => (
            <span className={`badge ${p.is_published ? 'badge--live' : 'badge--draft'}`}>{p.is_published ? 'Published' : 'Draft'}</span>
          ) },
          { header: 'Actions', className: 'table__actions', render: (p) => (
            <>
              <Link className="btn btn--small btn--ghost" to={`/work/${p.slug}`} target="_blank">View</Link>
              <Link className="btn btn--small btn--ghost" to={`/admin/projects/${p.slug}`}>Edit</Link>
              <button className="btn btn--small btn--ghost" onClick={() => toggle(p)}>{p.is_published ? 'Unpublish' : 'Publish'}</button>
              <button className="btn btn--small btn--danger" onClick={() => remove(p)}>Delete</button>
            </>
          ) },
        ]}
      />
    </>
  )
}

function CategoriesTab({ flash }) {
  const [cats, setCats] = useState(null)
  const [name, setName] = useState('')
  const load = useCallback(() => { api('/categories/').then(setCats) }, [])
  useEffect(load, [load])

  async function add(e) {
    e.preventDefault()
    try {
      await api('/categories/', { method: 'POST', auth: true, body: { name } })
      setName(''); load(); flash('Category added.')
    } catch (err) { flash(err.message, true) }
  }
  async function remove(c) {
    if (!window.confirm(`Delete category "${c.name}"?`)) return
    try {
      await api(`/categories/${c.id}/`, { method: 'DELETE', auth: true })
      load(); flash('Category deleted.')
    } catch (err) { flash(err.message, true) }
  }

  return (
    <>
      <form className="toolbar" onSubmit={add}>
        <input className="inline-input" required maxLength={60} placeholder="New category name"
          value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn--green">Add category</button>
      </form>
      {!cats ? <p className="muted">Loading…</p> : (
        <DataTable
          rows={cats}
          searchText={(c) => c.name}
          placeholder="Search categories…"
          columns={[
            { header: 'Name', render: (c) => <strong>{c.name}</strong> },
            { header: 'Published projects', render: (c) => <span className="muted">{c.project_count}</span> },
            { header: 'Actions', className: 'table__actions', render: (c) => (
              <button className="btn btn--small btn--danger" onClick={() => remove(c)}>Delete</button>
            ) },
          ]}
        />
      )}
    </>
  )
}

/**
 * One add / edit / delete screen reused for Services and Stats.
 * `fields` describes the form, `renderRow` describes how an existing item looks in the list.
 */
function ItemsTab({ flash, endpoint, noun, fields, renderRow }) {
  const blank = Object.fromEntries(fields.map((f) => [f.name, '']))
  const [items, setItems] = useState(null)
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    api(`/${endpoint}/`).then(setItems).catch((e) => flash(e.message, true))
  }, [endpoint, flash])
  useEffect(load, [load])

  function startEdit(item) {
    setEditingId(item.id)
    setForm(Object.fromEntries(fields.map((f) => [f.name, item[f.name] ?? ''])))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function reset() {
    setEditingId(null)
    setForm(blank)
  }

  async function submit(e) {
    e.preventDefault()
    const body = {}
    for (const f of fields) {
      const v = form[f.name]
      if (f.type === 'number') body[f.name] = v === '' ? (f.name === 'order' ? 0 : undefined) : Number(v)
      else body[f.name] = v
    }
    setSaving(true)
    try {
      await api(editingId ? `/${endpoint}/${editingId}/` : `/${endpoint}/`, {
        method: editingId ? 'PATCH' : 'POST', auth: true, body,
      })
      flash(editingId ? `${noun} updated.` : `${noun} added.`)
      reset(); load()
    } catch (err) { flash(err.message, true) }
    finally { setSaving(false) }
  }

  async function remove(item) {
    if (!window.confirm(`Delete this ${noun.toLowerCase()}?`)) return
    try {
      await api(`/${endpoint}/${item.id}/`, { method: 'DELETE', auth: true })
      if (editingId === item.id) reset()
      load(); flash(`${noun} deleted.`)
    } catch (err) { flash(err.message, true) }
  }

  return (
    <div className="items-layout">
      <form className="card form item-form" onSubmit={submit}>
        <strong>{editingId ? `Edit ${noun.toLowerCase()}` : `Add a ${noun.toLowerCase()}`}</strong>
        {fields.map((f) => (
          <label key={f.name}>
            <span>{f.label} {f.hint && <small>({f.hint})</small>}</span>
            {f.textarea ? (
              <textarea rows={3} required={f.required} maxLength={f.maxLength} value={form[f.name]}
                onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
            ) : (
              <input type={f.type || 'text'} min={f.type === 'number' ? 0 : undefined} required={f.required}
                maxLength={f.maxLength} value={form[f.name]}
                onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="form__actions">
          <button className="btn btn--green" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : `Add ${noun.toLowerCase()}`}</button>
          {editingId && <button type="button" className="btn btn--ghost" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <section className="items-panel">
        <strong className="items-panel__title">Existing {noun.toLowerCase()}s{items ? ` (${items.length})` : ''}</strong>
        {!items && <p className="muted">Loading…</p>}
        {items?.length === 0 && <p className="muted">Nothing here yet. Add the first one using the form.</p>}
        <ul className="rows items-scroll">
        {items?.map((item) => (
          <li key={item.id} className="row">
            {renderRow(item)}
            <div className="row__actions">
              <button className="btn btn--small btn--ghost" onClick={() => startEdit(item)}>Edit</button>
              <button className="btn btn--small btn--danger" onClick={() => remove(item)}>Delete</button>
            </div>
          </li>
        ))}
        </ul>
      </section>
    </div>
  )
}

const SERVICE_FIELDS = [
  { name: 'title', label: 'Title', required: true, maxLength: 80 },
  { name: 'icon', label: 'Icon', hint: 'a symbol or emoji, e.g. ◐ or 🚀', maxLength: 8 },
  { name: 'description', label: 'Description', textarea: true, required: true, maxLength: 300 },
  { name: 'order', label: 'Order', type: 'number', hint: 'lower numbers show first' },
]

const STAT_FIELDS = [
  { name: 'value', label: 'Number', type: 'number', required: true },
  { name: 'suffix', label: 'Suffix', hint: 'optional, e.g. + or %', maxLength: 6 },
  { name: 'label', label: 'Label', required: true, maxLength: 60 },
  { name: 'order', label: 'Order', type: 'number', hint: 'lower numbers show first' },
]

function MessagesTab({ flash }) {
  const [msgs, setMsgs] = useState(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    api('/contact/', { auth: true }).then(setMsgs).catch((e) => flash(e.message, true))
  }, [flash])
  if (!msgs) return <p className="muted">Loading messages…</p>
  if (!msgs.length) return <p className="muted">No messages yet.</p>
  const q = query.trim().toLowerCase()
  const shown = q ? msgs.filter((m) => m.email.toLowerCase().includes(q)) : msgs
  return (
    <>
    <SearchBox value={query} onChange={setQuery} placeholder="Search by email address…" />
    {shown.length === 0 && <p className="muted">No messages match that email.</p>}
    <ul className="rows">
      {shown.map((m) => (
        <li key={m.id} className="row row--msg">
          <div className="row__main">
            <strong>{m.name} <a href={`mailto:${m.email}`}>{m.email}</a></strong>
            <span className="muted">{new Date(m.created_at).toLocaleString()}</span>
            <p>{m.message}</p>
          </div>
        </li>
      ))}
    </ul>
    </>
  )
}

const TABS = [
  ['projects', 'Projects'],
  ['categories', 'Categories'],
  ['services', 'Services'],
  ['stats', 'Stats'],
  ['messages', 'Messages'],
  ['profile', 'Profile'],
  ['site', 'Home text'],
]

export default function Dashboard() {
  const { user, logout } = useAuth()
  const site = useSite()
  const navigate = useNavigate()
  const [tab, setTab] = useState('projects')
  const [toast, setToast] = useState(null)

  const flash = useCallback((text, isError = false) => {
    setToast({ text, isError })
    setTimeout(() => setToast(null), 3500)
  }, [])

  async function signOut() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="admin">
      <header className="admin__bar">
        <div className="container admin__bar-inner">
          <Link to="/" className="logo">
            {site?.logo_url
              ? <img src={site.logo_url} alt="" className="logo__img" />
              : <span className="logo__mark" />}
            {site?.brand_name} <span className="muted admin__label">Admin Profile</span>
          </Link>
          <div className="admin__user">
            <span className="admin__who"><span className="admin__who-prefix">Signed in as </span>{user.name || user.username}</span>
            <button className="btn btn--small btn--ghost" onClick={signOut}>Log out</button>
          </div>
        </div>
      </header>
      <main className="container admin__main">
        <h1>Dashboard</h1>
        <div className="tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={`tab ${tab === key ? 'tab--on' : ''}`}
              onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        {tab === 'projects' && <ProjectsTab flash={flash} />}
        {tab === 'categories' && <CategoriesTab flash={flash} />}
        {tab === 'services' && (
          <ItemsTab flash={flash} endpoint="services" noun="Service" fields={SERVICE_FIELDS}
            renderRow={(s) => (
              <>
                <span className="row__icon" aria-hidden>{s.icon || '◐'}</span>
                <div className="row__main"><strong>{s.title}</strong><span className="muted">{s.description}</span></div>
              </>
            )} />
        )}
        {tab === 'stats' && (
          <ItemsTab flash={flash} endpoint="stats" noun="Stat" fields={STAT_FIELDS}
            renderRow={(s) => (
              <div className="row__main"><strong>{s.value}{s.suffix}</strong><span className="muted">{s.label}</span></div>
            )} />
        )}
        {tab === 'site' && <SiteTab flash={flash} />}
        {tab === 'messages' && <MessagesTab flash={flash} />}
        {tab === 'profile' && <ProfileTab flash={flash} />}
      </main>
      {toast && <div className={`toast ${toast.isError ? 'toast--err' : ''}`} role="status">{toast.text}</div>}
    </div>
  )
}