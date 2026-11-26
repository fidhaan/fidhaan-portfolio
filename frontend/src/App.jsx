import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { RequireAdmin } from './auth'
import Home from './pages/Home'
import ProjectDetail from './pages/ProjectDetail'
import Login from './pages/Login'

// Admin code is only downloaded when an administrator visits it.
const Dashboard = lazy(() => import('./admin/Dashboard'))
const ProjectForm = lazy(() => import('./admin/ProjectForm'))

export default function App() {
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
