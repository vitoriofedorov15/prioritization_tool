import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import ResultsChart from '../components/ResultsChart'
import { DuplicateReview } from '../components/DuplicateReview'
import { draftRow, mergeGroup, roles } from '../pages/review'
import { compareRows, separatePairs } from '../pages/duplicates'
import { ranking } from '../pages/scores'
import csv from '../../../examples/fintech-quarter/options.csv?raw'
import runs from '../../../examples/fintech-quarter/results.json'
import extraction from '../../../examples/ai-intake/verification-duplicate-check.json'
import neighbors from './neighbors.json'
import { adjust, readOptions, scoreOptions } from './weights'

const repo = 'https://github.com/vitoriofedorov15/prioritization_tool'
const options = readOptions(csv)
const [baseline, , topsis] = runs
const initial = [45, 35, 20]
const drafts = extraction.batches.flatMap(batch => batch.requirements.map(draftRow))

function Dashboard() {
  const [weights, setWeights] = useState(initial)
  const results = scoreOptions(options, weights)
  const leaders = ranking(results).filter(row => row.rank === 1)
  const comparisons = [
    { ...baseline, method_name: 'Baseline', session_id: 'base' },
    { results, method: 'moscow', method_name: 'Your weights', session_id: 'current' },
    { ...topsis, method_name: 'TOPSIS reference', session_id: 'reference' },
  ]
  return <>
    <p className="eyebrow">Fintech onboarding · 12 features · 3 stakeholders</p>
    <h1 className="text-2xl sm:text-3xl font-bold">Which feature should ship first?</h1>
    <p className="text-slate-600 mt-2 text-sm">Try the risk-first scenario, then adjust the sliders to see when the lead changes.</p>
    <div className="grid gap-5 lg:grid-cols-[18rem_1fr] mt-6 items-start">
      <aside className="card overflow-hidden">
        <div className="p-5 bg-slate-800 text-white" role="status">
          <p className="text-xs text-slate-300 mb-1">{leaders.length > 1 ? 'Tied for first' : 'Top priority'}</p>
          <strong className="text-lg leading-tight">{leaders.map(row => row.name).join(' · ')}</strong>
        </div>
        <div className="p-5">
          <h2 className="font-semibold mb-3">Stakeholder weights</h2>
          <div className="switcher">
            <button aria-pressed={weights.join() === initial.join()} onClick={() => setWeights(initial)}>Baseline</button>
            <button aria-pressed={weights.join() === '20,20,60'} onClick={() => setWeights([20,20,60])}>Risk first</button>
          </div>
          {roles.map((role, i) => <label key={role} className="block mt-5 text-sm">
            <span className="flex justify-between">{role}<strong className="tabular-nums text-blue-700">{weights[i]}%</strong></span>
            <input aria-label={role} aria-valuetext={weights[i] + '%'} className="w-full mt-2" type="range" min="1" max="98"
              value={weights[i]} onChange={event => setWeights(adjust(weights, i, Number(event.target.value)))}/>
          </label>)}
          <p className="text-xs text-slate-600 mt-3 leading-5">The other two weights adjust automatically to keep the total at 100%.</p>
        </div>
      </aside>
      <section className="card p-4 sm:p-5 min-w-0">
        <h2 className="font-semibold">Weighted MoSCoW ranking</h2>
        <p className="text-xs text-slate-600 mt-1 mb-2 leading-5">The leader scores 100. Select a row to compare its rank with the baseline and a fixed TOPSIS analysis.</p>
        <ResultsChart method="moscow" results={results} comparisons={comparisons} limit={6}/>
      </section>
    </div>
    <a className="guide-link inline-block mt-5" href={repo + '/tree/main/examples/fintech-quarter'}>Explore the ratings and scoring method ↗</a>
  </>
}

function Intake() {
  const [rows, setRows] = useState(drafts)
  const [threshold, setThreshold] = useState(0.55)
  const [separate, setSeparate] = useState(new Set())
  const matches = { ...compareRows(rows, neighbors, threshold, separate), total: rows.length }
  return <>
    <p className="eyebrow">Identity verification · {extraction.feedback.length} messages · {drafts.length} initial drafts</p>
    <div className="flex flex-wrap gap-3 justify-between items-center">
      <h1 className="text-2xl sm:text-3xl font-bold">Which requests mean the same thing?</h1>
      <button className="btn-secondary text-xs" onClick={() => {
        setRows(drafts)
        setThreshold(0.55)
        setSeparate(new Set())
      }}>Reset review</button>
    </div>
    <p className="mt-2 text-sm text-slate-600">This example uses a saved Gemini extraction and precomputed MiniLM scores. Review the matches in your browser. The notification and opposing fraud rules should stay separate.</p>
    <details className="my-5 text-sm">
      <summary className="guide-link cursor-pointer">Read the original messages</summary>
      {extraction.feedback.map(source => <p key={source.source_id} className="my-3"><strong>{source.source_id} · {source.stakeholder_role}</strong> — {source.text}</p>)}
    </details>
    <DuplicateReview matches={matches} threshold={threshold} setThreshold={setThreshold}
      merge={(target, group) => setRows(mergeGroup(rows, target.id, group.map(row => row.id)))}
      keep={group => setSeparate(new Set([...separate, ...separatePairs(group)]))}
      separated={separate.size > 0} reset={() => setSeparate(new Set())} sample />
    <section className="card p-5">
      <h2 className="font-semibold" role="status">Review list · {rows.length} requirements</h2>
      <p className="text-xs mt-1 mb-3 text-slate-600">Expand any item to trace its wording back to the original message.</p>
      {rows.map(row => <div key={row.id} className="border-t py-3 flex justify-between items-start gap-2 text-sm">
        <details className="min-w-0">
          <summary className="cursor-pointer font-medium">{row.title} <span className="text-slate-500 text-xs">· {row.originals.map(item => item.source_id).join(', ')}</span></summary>
          {row.originals.map(item => <p key={item.requirement_id} className="mt-2 text-slate-600">
            <strong>{item.source_id} · {item.stakeholder_role}</strong> “{item.evidence_quote}”
          </p>)}
        </details>
        {row.originals.length > 1 && <button className="guide-link" onClick={() =>
          setRows(rows.flatMap(r => r === row ? row.originals.map(draftRow) : r))}>Split</button>}
      </div>)}
    </section>
  </>
}

function Demo() {
  const [review, setReview] = useState(false)
  return <div className="min-h-screen bg-slate-50">
    <header className="bg-white border-b">
      <div className="workspace !py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 font-semibold tracking-tight">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#1d4ed8"/>
            <path stroke="white" strokeWidth="3" d="M7 10h18M7 16h13M7 22h8"/>
          </svg>
          Requirements Prioritization Tool
        </div>
        <nav className="switcher" aria-label="Interactive examples">
          <button aria-pressed={!review} onClick={() => setReview(false)}>Dashboard</button>
          <button aria-pressed={review} onClick={() => setReview(true)}>AI Intake</button>
        </nav>
        <a className="guide-link" href={repo}>GitHub ↗</a>
      </div>
    </header>
    <main className="workspace">
      <div hidden={review}><Dashboard /></div>
      <div hidden={!review}><Intake /></div>
      <footer className="mt-6 border-t pt-4 flex flex-wrap justify-between gap-3 text-xs text-slate-600">
        <span>Interactive demo · Two independent examples with synthetic data. Changes last until reload.</span>
        <a className="hover:underline" href={repo + '/blob/main/docs/research/requirements-prioritization.en.md'}>Read the research report ↗</a>
      </footer>
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<Demo />)
