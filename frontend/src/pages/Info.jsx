import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import report from '../../../docs/research/requirements-prioritization.en.pdf?url'
import MethodExample from '../components/MethodExamples'
import { methods, analyze, findFamily, explore } from './methods'

const repository = 'https://github.com/vitoriofedorov15/prioritization_tool'
const workflow = [
  ['Feedback', 'Operations asks, “Can customers track their ID review in the app?” Save the role and original words so the team can check the source later.'],
  ['AI extraction', 'With your permission, Gemini proposes a requirement such as “Show verification status”. The app checks that each quote occurs in the cited message.'],
  ['Human review', 'Local MiniLM finds similar wording. “Allow blurry photos” and “Block blurry photos” may look similar. Gemini can flag the contradiction. A reviewer decides which wording to keep.'],
  ['Prioritization', 'Rate the approved requests and confirm role weights. The app calculates MoSCoW scores. If your team already has scores in CSV files, go directly to Methods.'],
  ['Decision', 'Compare ranks in Dashboard. Raise the Risk weight to test the order, then check staffing, cost and dependencies before committing to a release.'],
]

function Workflow() {
  const [step, setStep] = useState(0)
  return <section className="my-7">
    <h2 className="text-xl font-semibold mb-3">From feedback to a decision</h2>
    <div className="guide-panel">
      <div className="grid sm:grid-cols-5 bg-slate-50" role="group" aria-label="Workflow steps">
        {workflow.map(([name],i) => <button key={name} onClick={() => setStep(i)}
          className={'text-sm flex items-center justify-start sm:justify-center gap-2 p-3 font-medium ' +
            (i === step ? 'bg-slate-100 text-slate-950' : 'text-slate-600 hover:bg-blue-50')} aria-pressed={i===step}>
          <span className="text-xs font-mono">{i+1}</span>{name}
        </button>)}
      </div>
      <p className="px-5 py-4 text-sm leading-6 min-h-20" aria-live="polite">{workflow[step][1]}</p>
    </div>
  </section>
}

function Explorer() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const id = params.get('method')
  const family = findFamily(id) ?? methods[0]
  const variant = family.variants.find(v => v.id === id) || family.variants[0]
  function choose(method) {
    navigate(explore(method), {replace:true})
  }
  return <section id="explorer" className="scroll-mt-5">
    <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
      <h2 className="font-semibold text-xl">Method explorer</h2>
      <Link to="/info#compare" className="guide-link">Compare methods ↓</Link>
    </div>
    <div className="guide-panel">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 border-b" role="group" aria-label="Method families">
        {methods.map(m => <button key={m.name} aria-pressed={family===m} onClick={() => choose(m.variants[0].id)}
          className={'px-2 py-3.5 text-sm font-medium border-b-2 ' + (family===m ? 'bg-blue-50 border-blue-700 text-blue-800' : 'border-transparent hover:bg-slate-50')}>{m.name}</button>)}
      </div>
      <div className="grid lg:grid-cols-2">
        <article className="p-5 sm:p-6 text-sm min-w-0">
          {family.variants.length > 1 && <div className="switcher mb-4" role="group" aria-label="Variant">
            {family.variants.map(v => <button key={v.id} aria-pressed={variant===v} onClick={() => choose(v.id)}>{v.label}</button>)}
          </div>}
          <h3 className="text-lg font-semibold tracking-tight">{family.question}</h3>
          <p className="my-2 text-slate-600 leading-6">{family.intro} {family.how}</p>
          <dl className="grid gap-3 my-5 text-slate-700">
            {[['When to use it',family.use],['Strength',family.strength],['Limitation',family.limit]].map(([key,text]) =>
              <div className="grid sm:grid-cols-[100px_1fr] gap-1" key={key}><dt className="font-semibold">{key}</dt><dd>{text}</dd></div>)}
          </dl>
          <details className="border-y py-3" key={variant.id}>
            <summary className="text-blue-700 cursor-pointer font-medium">Mathematical background</summary>
            <p className="font-mono text-xs bg-blue-50 py-3 px-2 rounded my-3">{variant.formula}</p>
            <p className="mb-2 leading-6">{variant.math}</p>
          </details>
          <div className="flex gap-4 flex-wrap items-center mt-5">
            <Link className="btn-primary" to={analyze(variant.id)}>Try this method →</Link>
            <a className="guide-link" href={report+'#page='+variant.page} target="_blank" rel="noreferrer">PDF · p. {variant.page} ↗</a>
          </div>
        </article>
        <div className="guide-chart">
          <p className="text-xs font-semibold tracking-wide text-slate-800 mb-3">Interactive example</p>
          <MethodExample key={variant.id} id={variant.id} />
        </div>
      </div>
    </div>
  </section>
}

function Comparison() {
  return <section className="my-9 scroll-mt-4" id="compare">
    <h2 className="text-xl font-semibold mb-2">Compare methods</h2>
    <p className="text-sm text-slate-600 mb-4">Setup reflects the effort to prepare inputs. Select a method to try its example. A fuzzy rating lets a value match a description by degrees.</p>
    <div className="overflow-auto border border-slate-200 rounded-xl">
      <table className="w-full text-xs text-left">
        <thead className="bg-slate-50"><tr>{['Method','Setup','Inputs','Uncertainty','Stakeholders','Read the result as'].map(t => <th className="p-3" key={t}>{t}</th>)}</tr></thead>
        <tbody>{methods.map(m => <tr key={m.name} className="border-t border-slate-100">
          <th className="p-3 whitespace-nowrap"><Link to={explore(m.variants[0].id)} className="guide-link">{m.name}</Link></th>
          {[m.complexity,m.inputs,m.uncertainty,m.roles,m.output].map(t => <td className="p-3 min-w-24" key={t}>{t}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>
}

export default function Info() {
  return <main className="workspace">
    <p className="eyebrow">Info / Getting started</p>
    <h1 className="text-3xl font-semibold">How to prioritize requirements</h1>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">Product wants faster sign-up. Operations wants fewer support calls. Risk wants stronger checks. When the team can only ship one change, the method you choose determines which questions you answer and which trade-offs become visible.</p>
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      <Link className="guide-link" to="/intake">Start from feedback →</Link>
      <Link className="guide-link" to="/">Start with a CSV or demo →</Link>
      <Link className="guide-link" to="/info#research">Research and documentation ↓</Link>
    </div>
    <Workflow />
    <Explorer />
    <Comparison />
    <section className="demo-banner" id="research">
      <h2 className="font-semibold text-xl">Research and documentation</h2>
      <p className="text-sm mt-2 font-semibold">User Requirements Prioritization Based on Crisp and Fuzzy Approaches</p>
      <p className="text-sm mt-1 text-slate-600">Viktor Fedorov · Higher School of Economics · 63 pages</p>
      <p className="text-sm my-3 max-w-3xl">The report explores additional models, including interval TOPSIS on page 23. The nine options here follow the current software. These short examples use synthetic data.</p>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <a className="guide-link" href={report} target="_blank" rel="noreferrer">Read full research ↗</a>
        <a className="guide-link" download="requirements-prioritization.en.pdf" href={report}>Download PDF ↓</a>
        <a className="guide-link" href={report+'#page=10'} target="_blank" rel="noreferrer">View methodology ↗</a>
        <a className="guide-link" href={repository} target="_blank" rel="noreferrer">GitHub repository ↗</a>
      </div>
    </section>
  </main>
}
