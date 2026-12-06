import { Route, Routes } from 'react-router-dom'
import { RequireAdmin } from './auth'
import Home from './pages/Home'
import ProjectDetail from './pages/ProjectDetail'
import Login from './pages/Login'
import { lazy, Suspense, useEffect } from 'react'
import { useSite } from './site'

// Admin code is only downloaded when an administrator visits it.
const Dashboard = lazy(() => import('./admin/Dashboard'))
const ProjectForm = lazy(() => import('./admin/ProjectForm'))

// Browser tab icon and title follow the admin's settings; index.html holds the defaults.
function useFavicon() {
  const site = useSite()
  const logo = site?.logo_url
  const title = site?.brand_name
    ? `${site.brand_name}${site.hero_eyebrow ? ` | ${site.hero_eyebrow}` : ''}`
    : null

  useEffect(() => {
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.dataset.defaultHref ??= link.getAttribute('href') || ''
    if (logo) {
      link.removeAttribute('type')
      link.href = logo
    } else if (link.dataset.defaultHref) {
      link.type = 'image/svg+xml'
      link.href = link.dataset.defaultHref
    }
  }, [logo])

  useEffect(() => {
    if (title) document.title = title
  }, [title])
}

export default function App() {
  useFavicon()
  return (
    <Suspense fallback={<div className="center-screen">Loading…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/work/:slug" element={<ProjectDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<RequireAdmin><Dashboard /></RequireAdmin>} />
        <Route path="/admin/projects/new" element={<RequireAdmin><ProjectForm /></RequireAdmin>} />
        <Route path="/admin/projects/:slug" element={<RequireAdmin><ProjectForm /></RequireAdmin>} />
        <Route path="*" element={<div className="center-screen">Page not found. <a href="/">Go home</a></div>} />
      </Routes>
    </Suspense>
  )
}
