import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Intake from './pages/Intake'
import Home from './pages/Home'
import Analysis from './pages/Analysis'
import Dashboard from './pages/Dashboard'
import Info from './pages/Info'
import { methods } from './pages/methods'
import { useApp } from './context/AppContext'

const links = [
  ['/methods', 'Methods', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
  ['/intake', 'AI Intake', 'M3 4h18v16H3zM3 13h5l2 3h4l2-3h5'],
  ['/dashboard', 'Dashboard', 'M3 3v18h18M8 16v-6m5 6V5m5 11v-4'],
  ['/info', 'Info', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5'],
]

// Preserve unsaved reviews and File objects in this tab only, without browser storage.
function WorkspacePage({ active, children }) {
  const [visited, setVisited] = useState(active)
  useEffect(() => { if (active) setVisited(true) }, [active])
  return active || visited ? <div hidden={!active}>{children}</div> : null
}

export default function App() {
  const { pathname, search, hash } = useLocation()
  const { completedSessions } = useApp()
  const current = pathname === '/' ? '/methods' : pathname
  const active = current === '/analysis' ? '/methods' : current
  const method = new URLSearchParams(search).get('method') || 'moscow'
  useEffect(() => {
    const target = document.getElementById(hash.slice(1))
    if (hash && target) target.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, search, hash])

  return <div className="min-h-screen md:flex">
    <header className="sidebar">
      <Link to="/" className="block font-semibold text-base tracking-tight leading-tight md:px-2">
        Requirements Prioritization Tool
      </Link>
      <nav className="grid grid-cols-4 md:flex md:flex-col gap-1 mt-3 md:mt-8" aria-label="Workspace">
        {links.map(([to, label, icon]) =>
          <Link key={to} to={to} aria-current={active === to ? 'page' : undefined} className="nav-item">
            <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
            {label}
            {to === '/dashboard' && completedSessions.length > 0 && <span className="hidden md:block ml-auto text-xs">{completedSessions.length}</span>}
          </Link>)}
      </nav>
    </header>
    <div className="min-w-0 flex-1">
      <WorkspacePage active={current === '/methods'}><Home /></WorkspacePage>
      <WorkspacePage active={current === '/intake'}><Intake /></WorkspacePage>
      {methods.flatMap(m => m.variants).map(({id}) =>
        <WorkspacePage key={id} active={current === '/analysis' && method === id}><Analysis method={id} /></WorkspacePage>)}
      {current === '/analysis' && !methods.some(m => m.variants.some(v => v.id === method)) &&
        <main className="workspace">Unknown method. <Link className="text-blue-700" to="/">Return to Methods</Link></main>}
      <WorkspacePage active={current === '/dashboard'}><Dashboard /></WorkspacePage>
      {current === '/info' && <Info />}
      {active !== '/methods' && !links.some(([path]) => path === active) &&
        <main className="workspace">Page not found. <Link className="text-blue-700" to="/">Return to Methods</Link></main>}
    </div>
  </div>
}
