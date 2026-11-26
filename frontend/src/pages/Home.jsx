import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { api } from '../api'
import Navbar from '../components/Navbar'
import Reveal from '../components/Reveal'
import ContactForm from '../components/ContactForm'

function Counter({ value, suffix }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView) return
    const start = performance.now()
    let raf
    const tick = (t) => {
      const p = Math.min((t - start) / 1200, 1)
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, value])
  return <span ref={ref}>{n}{suffix}</span>
}

// Shared by the Projects and Services rows: tracks scroll position so the arrows know when they can move.
function useCarousel(dependency) {
  const trackRef = useRef(null)
  const [edge, setEdge] = useState({ prev: false, next: false })

  const updateEdge = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setEdge({
      prev: el.scrollLeft > 4,
      next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    updateEdge()
    window.addEventListener('resize', updateEdge)
    return () => window.removeEventListener('resize', updateEdge)
  }, [updateEdge, dependency])

  function page(direction) {
    const el = trackRef.current
    el?.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' })
  }

  return { trackRef, edge, updateEdge, page }
}

function Arrows({ edge, page, label }) {
  if (!edge.prev && !edge.next) return null // everything already fits, no arrows needed
  return (
    <div className="arrows">
      <button className="arrow" aria-label={`Previous ${label}`} disabled={!edge.prev} onClick={() => page(-1)}>←</button>
      <button className="arrow" aria-label={`Next ${label}`} disabled={!edge.next} onClick={() => page(1)}>→</button>
    </div>
  )
}

function Hero({ site }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y1 = useTransform(scrollYProgress, [0, 1], [0, 140])
  const y2 = useTransform(scrollYProgress, [0, 1], [0, -90])
  const words = [
    { text: site.hero_greeting }, { text: site.hero_headline },
    ...site.hero_highlight.split(' ').filter(Boolean).map((text) => ({ text, grad: true })),
  ].filter((w) => w.text)
  return (
    <section className="hero" ref={ref}>
      <motion.div className="blob blob--a" style={{ y: y1 }} />
      <motion.div className="blob blob--b" style={{ y: y2 }} />
      <div className="container hero__inner">
        <motion.p className="eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
          {site.hero_eyebrow}
        </motion.p>
        <h1>
          {words.map((w, i) => (
            <motion.span
              key={`${i}-${w.text}`}
              className={`hero__word ${w.grad ? 'grad' : ''}`}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.12, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              {w.text}{' '}
            </motion.span>
          ))}
        </h1>
        {site.hero_lead && (
          <motion.p className="hero__lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
            {site.hero_lead}
          </motion.p>
        )}
        <motion.div className="hero__cta" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
          <a className="btn" href="#portfolio">View my work</a>
          <a className="btn btn--ghost" href="#contact">Get in touch</a>
        </motion.div>
      </div>
    </section>
  )
}

function Portfolio() {
  const [projects, setProjects] = useState(null)
  const [categories, setCategories] = useState([])
  const [active, setActive] = useState('all')
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/projects/'), api('/categories/')])
      .then(([p, c]) => { setProjects(p); setCategories(c.filter((x) => x.project_count > 0)) })
      .catch((e) => setError(e.message))
  }, [])

  const shown = projects?.filter((p) => active === 'all' || p.category_slug === active)

  const { trackRef, edge, updateEdge, page } = useCarousel(shown?.length)

  useEffect(() => { trackRef.current?.scrollTo({ left: 0 }) }, [active])

  return (
    <section id="portfolio" className="section section--alt">
      <div className="container">
        <div className="section__head">
          <Reveal>
            <p className="eyebrow">Portfolio</p>
            <h2>Selected work</h2>
          </Reveal>
          <Arrows edge={edge} page={page} label="projects" />
        </div>
        <div className="filters" role="tablist" aria-label="Filter projects">
          {[{ slug: 'all', name: 'All' }, ...categories].map((c) => (
            <button key={c.slug} role="tab" aria-selected={active === c.slug}
              className={`chip ${active === c.slug ? 'chip--on' : ''}`} onClick={() => setActive(c.slug)}>
              {c.name}
            </button>
          ))}
        </div>
        {error && <p className="note note--err">Could not load projects: {error}</p>}
        {projects && shown.length === 0 && <p className="muted">No projects yet. Check back soon.</p>}
        <div className="carousel__track" ref={trackRef} onScroll={updateEdge}>
          {!projects && !error && [0, 1, 2].map((i) => <div key={i} className="skeleton carousel__item" />)}
          {shown?.map((p) => (
            <motion.article key={p.id} className="work carousel__item"
              initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}>
              <Link to={`/work/${p.slug}`}>
                <div className="work__img"><img src={p.cover_image} alt={p.title} loading="lazy" /></div>
                <div className="work__body">
                  <span className="tag">{p.category_name}</span>
                  <h3>{p.title}</h3>
                  <p>{p.summary}</p>
                  <span className="work__more">View case study →</span>
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}

function Services({ services }) {
  const { trackRef, edge, updateEdge, page } = useCarousel(services.length)
  return (
    <section id="services" className="section section--alt">
      <div className="container">
        <div className="section__head">
          <Reveal>
            <p className="eyebrow">Services</p>
            <h2>What I do</h2>
          </Reveal>
          <Arrows edge={edge} page={page} label="services" />
        </div>
        <div className="carousel__track" ref={trackRef} onScroll={updateEdge}>
          {services.map((s, i) => (
            <Reveal key={s.id} delay={i * 0.08} className="card service carousel__item carousel__item--service">
              <span className="service__icon" aria-hidden>{s.icon || '◐'}</span>
              <h3>{s.title}</h3>
              <p>{s.description}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

// Shown only if the server can't be reached.
const FALLBACK_SITE = {
  brand_name: 'Fidhaan',
  footer_name: 'Muhammad Fidhaan F M',
  hero_eyebrow: 'Full-stack web developer',
  hero_greeting: "Hi, I'm Muhammad Fidhaan F M",
  hero_headline: 'I build',
  hero_highlight: 'modern web experiences.',
  hero_lead: 'I design and develop fast, responsive websites and web apps with React and Django.',
  about_text: '',
}

export default function Home() {
  const { hash } = useLocation()
  const [services, setServices] = useState([])
  const [stats, setStats] = useState([])
  const [site, setSite] = useState(null)

  // Services and stats are managed from the admin panel.
  useEffect(() => {
    api('/services/').then(setServices).catch(() => {})
    api('/stats/').then(setStats).catch(() => {})
    api('/site/').then(setSite).catch(() => setSite(FALLBACK_SITE))
  }, [])

  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView(), 100)
  }, [hash])

  return (
    <>
      <Navbar />
      <main>
      {site ? <Hero site={site} /> : <section className="hero" />}

        <section id="about" className="section">
          <div className="container about">
            <Reveal>
              <p className="eyebrow">About</p>
              <h2>A bit about me</h2>
              {site?.about_text.split(/\n\s*\n/).filter((t) => t.trim()).map((t, i) => (
                <p key={i} className="muted">{t.trim()}</p>
              ))}
            </Reveal>
            {stats.length > 0 && (
              <div className="stats">
                {stats.map((s, i) => (
                  <Reveal key={s.id} delay={i * 0.08} className="stat">
                    <strong><Counter value={s.value} suffix={s.suffix} /></strong>
                    <span>{s.label}</span>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        {services.length > 0 && <Services services={services} />}

        <Portfolio />

        <section id="contact" className="section">
          <div className="container contact">
            <Reveal>
              <p className="eyebrow">Contact</p>
              <h2>Let's work together.</h2>
              <p className="muted">Tell me about your project. I reply within two business days.</p>
            </Reveal>
            <Reveal delay={0.1}><ContactForm /></Reveal>
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="container">© {new Date().getFullYear()} {site?.footer_name}. All rights reserved.</div>
      </footer>
    </>
  )
}