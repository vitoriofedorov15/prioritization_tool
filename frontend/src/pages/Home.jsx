import { Link } from 'react-router-dom'
import { useState } from 'react'
import MethodIcon from '../components/MethodIcon'
import DemoButton from '../components/DemoButton'
import ScoreBar from '../components/ScoreBar'
import demo from '../../../examples/fintech-quarter/results.json'
import { ranking } from './scores'
import { methods, analyze, explore } from './methods'

function Preview() {
  const [scenario, setScenario] = useState(0)
  const leaders = ranking(demo[scenario].results).slice(0, 3)
  return <section className="min-w-0 bg-white rounded-lg border border-blue-100 p-4">
    <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
      <h2 className="font-semibold text-sm">Onboarding · Top 3</h2>
      <div className="switcher" role="group" aria-label="Weight scenario">
        {['Baseline','Risk first'].map((name,i) => <button key={name}
          aria-pressed={i===scenario} onClick={() => setScenario(i)}>{name}</button>)}
      </div>
    </div>
    <div aria-live="polite">
      {leaders.map(row => <div key={row.name} className="mb-3">
        <div className="flex justify-between mb-1 text-xs gap-2"><span>{row.rank}. {row.name}</span>
          <strong className="tabular-nums">{row.score.toFixed(1)}</strong></div>
        <ScoreBar value={row.score} compact />
      </div>)}
      <p className="text-xs text-slate-600"><span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-900 font-medium">Risk {scenario ? 60 : 20}%</span> · MoSCoW · Synthetic data</p>
    </div>
  </section>
}

function MethodCard({ method }) {
  const {name, variants, intro, use} = method
  const [selected, setSelected] = useState(variants[0].id)
  const {files} = variants.find(v => v.id === selected)
  return <section className="card flex flex-col p-5 hover:border-blue-300">
    <div className="flex items-center gap-3">
      <MethodIcon method={variants[0].id} />
      <h3 className="font-semibold text-base">{name}</h3>
      <span className="ml-auto text-xs text-slate-500">{files} CSV {files === 1 ? 'file' : 'files'}</span>
    </div>
    <p className="text-sm leading-5 mt-4">{intro}</p>
    <p className="text-xs leading-5 mt-2 mb-4 text-slate-600">{use}</p>
    <div className="mt-auto">
      {variants.length > 1 && <div className="switcher mb-3" role="group" aria-label={name + ' variant'}>
        {variants.map(v => <button key={v.id} aria-pressed={v.id === selected} onClick={() => setSelected(v.id)}>{v.label}</button>)}
      </div>}
      <div className="flex justify-between items-center gap-3 pt-3 border-t">
        <Link className="guide-link font-semibold" aria-label={'Open ' + name} to={analyze(selected)}>Open method →</Link>
        <Link className="text-sm text-slate-600 hover:underline" aria-label={'Learn more about ' + name} to={explore(selected)}>Learn more</Link>
      </div>
    </div>
  </section>
}

export default function Home() {
  return <main className="workspace">
    <section className="demo-banner grid lg:grid-cols-[1.13fr_1fr] items-center gap-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold leading-tight">Requirements Prioritization Tool</h1>
        <p className="text-sm leading-6 mt-3 text-slate-600 max-w-lg">Decide what to build first. Try 12 onboarding requests and see how the ranking changes when Risk gets a bigger say.</p>
        <div className="flex flex-wrap gap-3 items-center mt-5 text-sm">
          <DemoButton />
          <Link to="/intake" className="btn-secondary">Explore AI Intake →</Link>
        </div>
        <p className="mt-3 text-xs text-slate-600">Three local analyses. No files or API key needed.</p>
      </div>
      <Preview />
    </section>
    <div className="flex flex-wrap gap-2 justify-between items-center mt-7 mb-4">
      <div><h2 className="text-xl font-semibold">Choose a method</h2>
        <p className="text-sm text-slate-600 mt-1">Use your own CSV files or start with a built-in example.</p></div>
      <Link to="/info#compare" className="guide-link">Compare methods →</Link>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {methods.map(method => <MethodCard key={method.name} method={method} />)}
    </div>
  </main>
}
