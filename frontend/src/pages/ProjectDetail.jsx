import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '../api'
import Navbar from '../components/Navbar'
import Reveal from '../components/Reveal'

export default function ProjectDetail() {
  const { slug } = useParams()
  const [project, setProject] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    setProject(null)
    setError(null)
    window.scrollTo(0, 0)
    // auth: true lets an admin preview an unpublished project; the public never sees drafts.
    api(`/projects/${slug}/`, { auth: !!localStorage.getItem('portfolio_tokens') })
      .then(setProject)
      .catch((e) => setError(e))
  }, [slug])

  useEffect(() => {
    if (project) document.title = `${project.title} | Fidhaan`
    return () => { document.title = 'Fidhaan | Full-stack Web Developer' }
  }, [project])

  return (
    <>
      <Navbar />
      <main className="detail">
        {error && (
          <div className="container center-block">
            <h1>{error.status === 404 ? 'Project not found' : 'Something went wrong'}</h1>
            <p className="muted">{error.status === 404 ? 'It may have been unpublished or removed.' : error.message}</p>
            <Link className="btn" to="/">Back to home</Link>
          </div>
        )}
        {!project && !error && <div className="center-screen">Loading…</div>}
        {project && (
          <>
            <header className="container detail__head">
              <Link className="btn btn--ghost btn--small detail__top" to="/#portfolio">← Back</Link>
              {!project.is_published && <span className="badge badge--draft">Draft preview</span>}
              <motion.span className="tag" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{project.category_name}</motion.span>
              <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>{project.title}</motion.h1>
              <p className="detail__summary">{project.summary}</p>
              <dl className="meta">
                {project.client && <div><dt>Client</dt><dd>{project.client}</dd></div>}
                <div><dt>Category</dt><dd>{project.category_name}</dd></div>
                <div><dt>Published</dt><dd>{new Date(project.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}</dd></div>
                {project.project_url && (
                  <div><dt>Live site</dt><dd><a href={project.project_url} target="_blank" rel="noopener noreferrer">Visit ↗</a></dd></div>
                )}
              </dl>
            </header>
            <div className="container">
              <motion.img className="detail__cover" src={project.cover_image} alt={project.title}
                initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7 }} />
              <article className="prose">
                {project.description.split(/\n\s*\n/).map((para, i) => <Reveal as="p" key={i}>{para}</Reveal>)}
              </article>
              {project.gallery.length > 0 && (
                <div className="gallery">
                  {project.gallery.map((g) => (
                    <Reveal as="figure" key={g.id}>
                      <img src={g.image} alt={g.caption || project.title} loading="lazy" />
                      {g.caption && <figcaption>{g.caption}</figcaption>}
                    </Reveal>
                  ))}
                </div>
              )}
              
            </div>
          </>
        )}
      </main>
    </>
  )
}
