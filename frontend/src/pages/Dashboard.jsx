import { useState, useRef, useEffect } from 'react'
import DemoButton from '../components/DemoButton'
import { ranking } from './scores'
import { Link } from 'react-router-dom'
import Scenario from '../components/Scenario'
import { useApp } from '../context/AppContext'
import ChatPanel from '../components/ChatPanel'
import ResultsChart from '../components/ResultsChart'
import ConflictAlert from '../components/ConflictAlert'

function RankComparison({ sessions }) {
  const columns = sessions.map(s => new Map(ranking(s.results).map(row => [row.name, row.rank])))
  const shared = [...new Set(columns.flatMap(col => [...col.keys()]))]
    .filter(name => columns.filter(col => col.has(name)).length > 1)
  if (!shared.length) return null
  return <details className="mt-4 text-sm">
    <summary className="cursor-pointer font-medium text-blue-700">Compare all shared items ({shared.length})</summary>
    <div className="overflow-auto max-h-96 mt-3">
      <table className="w-full text-xs text-right tabular-nums">
        <thead className="sticky top-0 bg-slate-50"><tr>
          <th className="p-3 text-left min-w-36">Requirement</th>
          {sessions.map(s => <th key={s.session_id} className="p-3 min-w-32">{s.method_name}</th>)}
        </tr></thead>
        <tbody>{shared.map(name => <tr key={name} className="border-b border-slate-100 hover:bg-slate-50">
          <td className="text-left p-3">{name}</td>
          {columns.map((col,i) => <td key={sessions[i].session_id} className="p-3">
            {col.has(name) ? '#' + col.get(name) : '–'}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </details>
}

export default function Dashboard() {
  const { completedSessions, selectedId, setSelectedId } = useApp()
  const [chat, setChat] = useState(false)
  const assistant = useRef(null)
  useEffect(() => {
    if (chat && window.matchMedia('(max-width: 1279px)').matches) {
      assistant.current?.scrollIntoView({block: 'start'})
    }
  }, [chat])
  const sessions = completedSessions.map((s, i) => ({...s, method_name: (i+1) + ' · ' + (s.method_name || s.method)}))
  const active = sessions.find(s => s.session_id === selectedId) || sessions.at(-1)

  if (!active) return <main className="workspace">
    <h1 className="font-semibold text-2xl mb-5">Dashboard</h1>
    <section className="demo-banner">
      <h2 className="text-xl font-semibold">Start your first analysis</h2>
      <p className="text-sm text-slate-600 my-3 max-w-xl">Run three analyses of the same 12 onboarding requests, or start with your own CSV files or stakeholder feedback.</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <DemoButton /><Link className="btn-secondary" to="/">Choose a method</Link>
        <Link className="btn-secondary" to="/intake">AI Intake</Link>
      </div>
    </section>
  </main>
  return <div className="flex flex-col xl:flex-row flex-1">
    <main className="workspace min-w-0">
      <div className="flex flex-wrap gap-3 justify-between items-end mb-5">
        <div>
          <p className="eyebrow">{active.demo ? 'Fintech demo' : active.method_name} / {sessions.length} {sessions.length === 1 ? 'analysis' : 'analyses'}</p>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link className="btn-secondary" to="/methods">Add method</Link>
          <button className="btn-primary" aria-expanded={chat} aria-controls="assistant"
            onClick={() => setChat(!chat)}>{chat ? 'Hide assistant' : 'AI Assistant'}</button>
        </div>
      </div>
      <div className="switcher mb-3" role="group" aria-label="Analysis">
        {sessions.map(s => <button key={s.session_id} aria-pressed={s.session_id === active.session_id}
          onClick={() => setSelectedId(s.session_id)}>{s.method_name}</button>)}
      </div>
      {active.demo && <p className="mb-3 text-sm bg-slate-50 border-l-4 border-slate-600 px-3 py-2">
        {active.shares ? 'Risk has ' + Math.round(active.shares.Risk*100) + '% influence. Switch between the two MoSCoW runs to see which items move.' : 'TOPSIS compares numeric criteria. Compare the order of the requirements across methods.'}
      </p>}
      {sessions.length > 1 && <p className="text-xs text-slate-600 mb-2">
        Select an item to compare its rank across analyses with matching names. Scores use each method’s own scale.
      </p>}
      <ResultsChart results={active.results} method={active.method} comparisons={sessions} />
      {sessions.length > 1 && <RankComparison sessions={sessions} />}
      {active.conflicts?.length > 0 && <section className="my-6 space-y-2">
        <h2 className="font-semibold text-sm">{active.conflicts.length} {active.conflicts.length === 1 ? 'conflict' : 'conflicts'} detected</h2>
        {active.conflicts.map(c => <ConflictAlert key={c.alternative} conflict={c} />)}
      </section>}
      {active.shares && <div className="mt-6"><Scenario key={active.session_id} sessionId={active.session_id}
        baseline={active.results} shares={active.shares} /></div>}
    </main>
    <aside id="assistant" ref={assistant} hidden={!chat} className="min-w-0 shrink-0">
      <button className="xl:hidden text-sm text-blue-700 p-3" onClick={() => {
        setChat(false)
        window.scrollTo(0, 0)
      }}>Back to ranking ↑</button>
      <ChatPanel key={active.session_id} sessionId={active.session_id} />
    </aside>
  </div>
}
