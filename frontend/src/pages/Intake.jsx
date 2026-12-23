import { Link } from 'react-router-dom'
import ScoreBar from '../components/ScoreBar'
import ResultsChart from '../components/ResultsChart'
import SourceEditor from '../components/SourceEditor'
import { ReviewChart, PairCheck } from '../components/IntakeInsights'
import Scenario from '../components/Scenario'
import ConflictAlert from '../components/ConflictAlert'
import { useEffect, useState } from 'react'
import { analyzeMethod, getAiInterpretation, intakeExample, intakeRequest, uploadFiles } from '../api'
import { useApp } from '../context/AppContext'
import { draftRow, exportPayload, mergeGroup, revise, roles, ratingTitles } from './review'
import { separatePairs } from './duplicates'
import { DuplicateReview, useDuplicateReview } from '../components/DuplicateReview'
import { importedRows, readFeedback, readUpload, saveExtraction, writtenDrafts } from './intakeFile'
import { emptyBatches, extractBatches, extractionResult } from './extraction'
import fintechJson from '../../../examples/ai-intake/fintech-priorities.json?raw'

const field = 'w-full rounded-lg border border-slate-300 p-2 text-sm focus:ring-2 focus:ring-blue-400'
const link = 'text-sm font-medium text-blue-700 hover:underline'
const steps = ['Feedback', 'Review', 'Ratings', 'Results']
const guidance = [
  'Enter stakeholder messages or import JSON. Use Gemini to extract requirements, or review a priorities file locally.',
  'Check each source, resolve duplicates and approve or reject every draft. Only approved items move to ratings.',
  'Confirm how much influence each team has. Then give each approved requirement one rating per team.',
  'Inspect the ranking, test a change in weights or open Dashboard to compare this result with other runs.',
]

function message(error) {
  const detail = error.response?.data?.detail
  if (Array.isArray(detail)) return detail.map(d => d.loc.slice(1).join('.') + ' ' + d.msg).join(' · ')
  return detail || error.message
}

function download(name, text) {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(new Blob([text], { type: name.endsWith('.csv') ? 'text/csv' : 'application/json' }))
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
}

function Evidence({ row }) {
  return row.originals.map(item => (
    <div key={item.requirement_id} className="border-l-2 border-blue-300 pl-3 my-3 text-sm">
      <div className="text-xs font-semibold text-slate-600">
        {item.source_id} · {item.stakeholder_role} · {item.type.replace('_', ' ')}
        {item.needs_review && <span className="text-slate-700"> · Ambiguous</span>}
      </div>
      <blockquote className="mt-1 break-words">“{item.evidence_quote}”</blockquote>
    </div>
  ))
}

function Matches({ matches, current, onMerge, available, threshold }) {
  const [picked, setPicked] = useState(null)
  if (current.status === 'rejected' || matches.comparing) return null
  const pairs = [...(matches.byId.get(current.id)?.values() || [])]
    .sort((a,b)=>Number(b.sameTitle)-Number(a.sameTitle) || b.score-a.score).slice(0,10)
  const selected = pairs.find(p => p.row.id === picked?.id && current.id === picked.current) || pairs[0]
  if (!selected) return null
  const other = selected.row
  return <section className="border-t pt-4 mt-5">
    <h3 className="font-semibold">Compare similar drafts</h3>
    <p className="text-xs text-slate-600 mt-1">The dashed line marks your threshold. A high score can also mean opposite rules.</p>
    <div className="score-list">
      <div className="score-line score-header"><span>ID</span><span>Candidate</span><span>Similarity</span><span className="text-right">Match</span></div>
      {pairs.map(({row, score, compatible, sameTitle, dismissed}) => <button key={row.id}
        className="score-line hover:bg-slate-50" aria-pressed={other === row}
        onClick={() => setPicked({id:row.id, current: current.id})}>
        <span className="break-all font-mono text-xs text-slate-500">{row.originals[0].source_id}</span>
        <span className="break-words">{row.title || 'Untitled'}
          <span className="block text-xs font-normal text-slate-600">
            {dismissed ? 'Kept separate' : !compatible ? 'Check differences' : sameTitle ? 'Same title' : score < threshold ? 'Below threshold' : ''}
          </span>
        </span>
        <ScoreBar value={score} maximum={1} threshold={threshold} />
        <span className="text-right">{score.toFixed(3)}</span>
      </button>)}
      <dl className="score-caption" aria-live="polite">
        <div><dt>Current · {current.status}</dt><dd>{current.description}</dd></div>
        <div><dt>Candidate · {other.status}</dt><dd>{other.description}</dd></div>
      </dl>
      <p className="text-xs text-slate-600 mt-2">MiniLM cosine {selected.cosine?.toFixed(3) ?? 'unavailable'} · Word overlap {selected.overlap.toFixed(3)} · Threshold {threshold.toFixed(2)}</p>
      <Evidence row={other} />
      <PairCheck key={JSON.stringify([current.id,current.description,other.id,other.description])}
        current={current} other={other} available={available} />
      {!selected.compatible ? <p className="text-sm text-slate-700">These drafts differ in scope, constraints or action. Check the original quotes before combining.</p>
        : selected.score < threshold && <p className="text-xs text-slate-800">This pair is below the merge threshold.</p>}
      {selected.score >= threshold && (selected.compatible ?
        <button className={link} onClick={() => onMerge(current,[current,other])}>Merge into current draft</button> :
        <details className="mt-2 text-sm"><summary className="cursor-pointer">Review a manual merge</summary>
          <p>Only combine if both requests mean the same thing. This keeps the current wording and both sources, and clears approval and ratings.</p>
          <button className={link} onClick={() => onMerge(current,[current,other])}>Confirm manual merge</button>
        </details>)}
    </div>
  </section>
}

function Review({ rows, setRows, next, available, sources, imported, asWritten, threshold, setThreshold, separate, setSeparate }) {
  const [selected, select] = useState(rows.find(r => r.status === 'pending')?.id || rows[0].id)
  const current = rows.find(r => r.id === selected)
  const matches = useDuplicateReview(rows,threshold,separate)
  const unresolved = matches.comparing || matches.groups.length > 0
  function merge(target, group) {
    setRows(mergeGroup(rows,target.id,group.map(row=>row.id)))
    select(target.id)
  }
  function keep(group) {
    setSeparate(prev=>new Set([...prev,...separatePairs(group)]))
  }
  const pending = rows.filter(r => r.status === 'pending')
  const missing = sources.filter(s => !rows.some(r => r.originals.some(d => d.source_id === s.source_id)))
  const count = rows.filter(r => r.status === 'approved').length
  const update = changed => setRows(rows.map(r => r === current ? changed : r))
  const decide = status => {
    update({ ...current, status, ratings: status === 'approved' ? current.ratings : {} })
    const nextDraft = pending.find(r => r !== current)
    if (nextDraft) select(nextDraft.id)
  }
  return <>
    <ReviewChart rows={rows} sources={sources} />
    <DuplicateReview matches={matches} threshold={threshold} setThreshold={setThreshold}
      merge={merge} keep={keep} separated={separate.size>0} reset={()=>setSeparate(new Set())} />
    {missing.length > 0 && <p role="status" className="text-sm mb-3 font-medium">
      No draft for {missing.map(s => s.source_id).join(', ')}. These messages will not enter the ranking.
    </p>}
    {imported && <p className="mb-4 text-sm bg-blue-50 p-3 rounded-lg">
      {rows.filter(r => roles.every(role => r.ratings[role])).length} of {rows.length} drafts have ratings from the file.
      Edited, merged or split requirements need new ratings.
    </p>}
    <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
      <h2 className="font-bold text-lg">Drafts for review</h2>
      <div className="flex items-center flex-wrap gap-3">
        {asWritten && !unresolved && pending.length > 1 && pending.every(r => roles.every(role => r.ratings[role])) &&
          <button className="btn-secondary text-sm" onClick={() => {
            setRows(rows.map(r => r.status === 'pending' ? { ...r, status:'approved' } : r))
            next()
          }}>Approve {pending.length} pending as written →</button>}
        {(unresolved || pending.length > 0 || !count) && <span className="text-xs text-slate-600">
          {unresolved ? 'Resolve the duplicate review above first.' : pending.length ? 'Review all drafts to continue.' : 'Approve at least one draft to continue.'}
        </span>}
        <button className="btn-primary" disabled={unresolved || !!pending.length || !count} onClick={next}>Rate approved items →</button>
      </div>
    </div>
    <div className="grid gap-5 lg:grid-cols-3 items-start">
      <div className="card overflow-y-auto max-h-44 lg:max-h-[80vh] lg:sticky lg:top-5">
        {rows.map((row, i) => <button key={row.id} onClick={() => select(row.id)}
          aria-pressed={row === current}
          className={'text-left block w-full border-b p-4 break-words ' +
            (row === current ? 'bg-blue-50 text-blue-800 border-l-4 border-l-blue-600' : 'hover:bg-slate-50')}>
          <div className={'text-xs uppercase tracking-wide mb-1 ' + (row.status === 'approved' ? 'text-emerald-700' : row.status === 'rejected' ? 'text-red-700' : 'text-slate-800')}>{i + 1} · {row.status} · {row.originals.map(o => o.source_id).join(', ')}</div>
          <div className="font-medium text-sm">{row.title || 'Untitled'}</div>
        </button>)}
      </div>
      <div className="lg:col-span-2 card p-5 min-w-0">
        <h2 className="font-semibold">Source evidence</h2>
        <Evidence row={current} />
        {current.originals.length > 1 && <button className={link} onClick={() => {
          const restored = current.originals.map(draftRow)
          keep(restored)
          setRows(rows.flatMap(r => r === current ? restored : [r]))
        }}>
          Split and restore original drafts</button>}
        <label className="block my-3 text-sm font-medium">Title
          <input className={field} maxLength={120} value={current.title}
            onChange={e => update(revise(current, { title: e.target.value }))} /></label>
        <label className="block text-sm font-medium">Requirement
          <textarea className={field} rows={3} maxLength={800} value={current.description}
            onChange={e => update(revise(current, { description: e.target.value }))} /></label>
        <div className="flex gap-3 mt-3" key={current.id}>
          <button className="btn-primary" disabled={!current.title.trim() || !current.description.trim() || current.status !== 'pending'}
            onClick={() => decide('approved')}>Approve</button>
          {current.status === 'rejected' ?
            <button className="btn-secondary" onClick={() => update(revise(current, {}))}>Restore</button> :
            <button className="btn-secondary" onClick={() => decide('rejected')}>Reject</button>}
        </div>
        <Matches available={available} matches={matches} threshold={threshold} current={current} onMerge={merge} />
      </div>
    </div>
  </>
}

export default function Intake() {
  const { addSession, setSelectedId } = useApp()
  const [example, setExample] = useState(null)
  const [raw, setRaw] = useState('')
  const [step, setStep] = useState(0)
  const [sources, setSources] = useState([])
  const [rows, setRows] = useState([])
  const [origin, setOrigin] = useState('')
  const [weights, setWeights] = useState({ Product: '0.45', Operations: '0.35', Risk: '0.20' })
  const [confirmed, setConfirmed] = useState(false)
  const [result, setResult] = useState(null)
  const [summary, setSummary] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const [threshold, setThreshold] = useState(0.55)
  const [separate, setSeparate] = useState(new Set())
  const titles = ratingTitles(rows)
  const [importMode, setImportMode] = useState(null)
  const [batches, setBatches] = useState([])
  const [progress, setProgress] = useState('')
  const complete = batches.filter(Boolean).length
  const ready = complete > 0 && complete === batches.length
  let feedback, feedbackError
  try { feedback = readFeedback(raw) } catch (e) { feedbackError = e.message }
  const payload = exportPayload(sources, rows, weights, confirmed)

  useEffect(() => {
    intakeExample().then(data => {
      setExample(data)
      setRaw(JSON.stringify(data.sources, null, 2))
    }).catch(() => setError('Cannot reach the API. Start the backend and reload.'))
  }, [])

  function go(index) {
    setError('')
    setStep(index)
    if (window.location.pathname === '/intake') window.scrollTo(0, 0)
  }

  async function run(action) {
    setError('')
    setBusy(true)
    try { await action() } catch (e) { setError(message(e)) } finally { setBusy(false) }
  }

  function changeFeedback(value) {
    setRaw(value)
    setBatches([])
    setProgress('')
    setConsent(false)
    setError('')
  }

  function loadFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setConsent(false)
    run(async () => {
      if (file.size > 1024 * 1024) throw new Error('Choose a JSON file smaller than 1 MB.')
      const loaded = await readUpload(await file.text())
      changeFeedback(loaded.raw)
      setBatches(loaded.batches)
    })
  }

  async function extract(input) {
    try {
      const result = await extractBatches({
        sources:input, consent, batches:batches.length ? batches : emptyBatches(input),
        request:intakeRequest,
        update: (saved, label) => { setBatches(saved); setProgress(label) },
      })
      if (!result.requirements.length) setBatches([])
      return result
    } finally { setProgress('') }
  }

  function downloadExtraction() {
    download('intake-extraction.json', saveExtraction(raw, batches))
  }

  function start(mode) {
    run(async () => {
      const sample = mode === 'sample'
      const input = sample ? example.sources : feedback.sources
      const data = sample ? example : mode === 'local' ? { requirements: await writtenDrafts(feedback) }
        : mode === 'saved' ? extractionResult(batches) : await extract(input)
      if (!data.requirements.length) throw new Error('No requirements found. Check the original feedback.')
      setOrigin(sample ? 'Synthetic example · Prepared drafts' : mode === 'local'
        ? 'Imported priorities · Original wording' : (mode === 'saved' ? 'Saved drafts · ' : 'Extracted by ') + data.model)
      setSources(input)
      setSeparate(new Set())
      setRows(sample ? data.requirements.map(draftRow) : importedRows(data.requirements, feedback.priorities))
      setImportMode(!sample && feedback.weights ? mode : null)
      setWeights(!sample && feedback.weights ? feedback.weights : { Product: '0.45', Operations: '0.35', Risk: '0.20' })
      setConfirmed(false)
      setConsent(false)
      go(1)
    })
  }

  async function rank() {
    const csv = await intakeRequest('export', payload)
    const files = Object.fromEntries(Object.entries(csv).map(([name, text]) =>
      [name, new File([text], name + '.csv', { type: 'text/csv' })]))
    const { session_id } = await uploadFiles('moscow', files)
    const analysis = await analyzeMethod('moscow', session_id)
    addSession({ ...analysis, session_id, method_name: 'MoSCoW · Intake' })
    setResult({ ...analysis, csv, session_id })
    setSummary('')
    go(3)
  }

  async function explain() {
    const response = await getAiInterpretation(result.session_id)
    if (!response.summary) throw new Error(response.error || 'Gemini is not configured.')
    setSummary(response.summary)
  }

  return <main className="workspace">
    <h1 className="text-2xl font-semibold">AI Requirements Intake</h1>
    <ol className="grid grid-cols-4 mt-5 gap-2 text-xs sm:text-sm">
      {steps.map((label, i) => <li key={label} aria-current={step === i ? 'step' : undefined}
        className={'flex flex-col sm:flex-row gap-2 sm:items-center border-b-2 pb-3 font-semibold ' +
          (i === step ? 'border-slate-600' : i < step ? 'border-blue-600 text-blue-700' : 'text-slate-500')}>
        <span className={'rounded-full w-6 h-6 inline-grid place-items-center text-xs ' +
          (i === step ? 'bg-slate-600 text-white' : i < step ? 'bg-blue-100' : 'bg-slate-100')}>{i < step ? '✓' : i + 1}</span>{label}</li>)}
    </ol>
    <p className="text-sm text-slate-600 mt-3 mb-4">{guidance[step]}</p>
    {step > 0 && <p className="text-xs text-slate-500 mb-4">{origin}</p>}
    {step === 1 && ready && sources !== example.sources && importMode !== 'local' &&
      <button className={link + ' mb-4'} onClick={downloadExtraction}>Download original extraction ↓</button>}
    {error && <p className="p-3 mb-4 rounded-lg bg-red-50 text-red-800 break-words" role="alert">{error}</p>}
    {step === 0 && <div className="grid lg:grid-cols-3 gap-5 items-start">
      <section className="card p-5 lg:col-span-2">
        <div className="flex flex-wrap gap-3 items-center mb-4 text-sm">
          <label className="btn-secondary relative cursor-pointer focus-within:ring-2 focus-within:ring-blue-500">
            Upload JSON
            <input type="file" accept=".json,application/json" disabled={busy || !example}
              className="absolute inset-0 w-full opacity-0 cursor-pointer" onChange={loadFile} />
          </label>
          <button className={link} disabled={busy || !example} onClick={() => changeFeedback(fintechJson)}>Load 12 fintech requests</button>
          <button className={link} onClick={() => download('fintech-priorities.json', fintechJson)}>Download JSON ↓</button>
        </div>
        <SourceEditor raw={raw} priorities={feedback?.weights ? feedback : null} disabled={busy || !example} onChange={changeFeedback} />
        {feedbackError && raw && <p className="text-sm text-red-800 mb-2" role="alert">{feedbackError}</p>}
        {feedback?.weights ? <div className="bg-slate-50 p-3 text-sm rounded-lg my-3" role="status">
          <strong>{feedback.sources.length} requests · {feedback.sources.length * roles.length} ratings</strong>
          <p className="text-xs text-slate-600 my-2">{roles.map(role => role + ' ' + +(100*feedback.weights[role]).toFixed(2) + '%').join(' · ')}</p>
          <button className="btn-demo" disabled={busy || !example} onClick={() => start('local')}>Review as written →</button>
          <p className="text-xs text-slate-600 mt-2">Keep one draft per request without Gemini. For AI extraction below, only message IDs, roles and text go to Gemini. Ratings carry over when a message yields one draft.</p>
        </div> : <p className="text-xs text-slate-500">Use unique IDs and up to 2,000 characters per message. Upload a priorities file or a JSON array of messages.</p>}
        {batches.length > 0 && <div className="my-4 p-3 bg-blue-50 text-sm rounded-lg">
          <div role="status" aria-live="polite">
            <strong>{complete} of {batches.length} batches saved · {extractionResult(batches).requirements.length} drafts</strong>
            <progress aria-label="Extraction progress" className="block my-2 w-full h-2 accent-blue-700" value={complete} max={batches.length} />
            {progress || (ready ? 'Ready for review. No new Gemini request needed.' : 'Resume to process unfinished batches only.')}
          </div>
          {complete > 0 && <>
            <p className="mt-1 mb-2 text-xs">Editing the feedback clears saved batches. Download them before refreshing and use Upload JSON to restore them.</p>
            <button className={link} onClick={downloadExtraction}>Download extraction ↓</button>
          </>}
        </div>}
        {ready ? <button className="btn-primary" disabled={busy} onClick={() => start('saved')}>Review saved drafts →</button> : <>
        <label className="flex items-start gap-2 my-4 text-sm">
          <input type="checkbox" className="mt-1" disabled={busy || !feedback || !example?.ai_available}
            checked={consent} onChange={e => setConsent(e.target.checked)} />
          I have permission to send these messages to Google Gemini for extraction. Busy batches may retry twice. Charges may apply.
        </label>
        <button className="btn-primary" disabled={busy || !consent || !feedback} onClick={() => start('gemini')}>
          {progress ? 'Extracting…' : batches.length ? 'Resume extraction' : 'Extract with Gemini'}</button>
        {example && !example.ai_available && <p className="text-sm mt-3 text-slate-800">Gemini is off. Set GEMINI_API_KEY locally and restart to extract new feedback.</p>}
        </>}
      </section>
      <aside className="rounded-lg border border-slate-200 bg-slate-50 p-5">
        <p className="text-xs text-slate-800 font-medium">Offline walkthrough</p>
        <h2 className="text-lg font-bold mt-2">Try six synthetic messages</h2>
        <p className="text-sm my-3">Start from the original sample and its prepared drafts, ignoring edits to the feedback. MiniLM compares the drafts locally.</p>
        <button className="btn-demo" disabled={!example || busy} onClick={() => start('sample')}>Review sample →</button>
        <p className="mt-4 text-xs text-slate-600">No Gemini request unless you choose to compare or explain. Your progress stays in this tab while you navigate. Download it before refreshing or closing the tab.</p>
      </aside>
    </div>}
    {step === 1 && <Review available={example.ai_available} sources={sources} rows={rows} setRows={setRows}
      threshold={threshold} setThreshold={setThreshold} separate={separate} setSeparate={setSeparate}
      imported={!!importMode} asWritten={importMode === 'local'} next={() => go(2)} />}
    {step === 2 && <section className="card p-5">
      <h2 className="font-bold text-lg">Confirm influence and rate each requirement</h2>
      <p className="text-sm text-slate-600 mt-1">Check the weights and ratings before calculating. Each role needs a positive share. Shares must total 1.</p>
      <div className="grid grid-cols-3 gap-3 my-4">
        {roles.map(role => <label key={role} className="text-sm">{role}
          <input className={field} type="number" disabled={busy} step="0.01" min="0" max="1" value={weights[role]}
            onChange={e => { setWeights({ ...weights, [role]: e.target.value }); setConfirmed(false) }} /></label>)}
      </div>
      <label className="text-sm"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> Confirm role weights
        (total {roles.reduce((sum, role) => sum + Number(weights[role]), 0).toFixed(3)})</label>
      <p className="text-sm mt-5 mb-2">Criterion · Role value. M = Must, S = Should, C = Could, W = Won’t.</p>
      <div className="overflow-x-auto">
        <table className="text-sm w-full text-left">
          <thead><tr><th>Approved requirement</th>{roles.map(role => <th className="p-2" key={role}>{role}</th>)}</tr></thead>
          <tbody>{rows.filter(r => r.status === 'approved').map(row => <tr key={row.id} className="border-t">
            <td className="py-3 min-w-48"><strong>{titles.get(row.id)}</strong><p>{row.description}</p></td>
            {roles.map(role => <td key={role} className="p-2">
              <select disabled={busy} aria-label={titles.get(row.id) + ' · ' + role} className={field} value={row.ratings[role] || ''}
                onChange={e => setRows(rows.map(r => r !== row ? r : { ...r, ratings: { ...r.ratings, [role]: e.target.value } }))}>
                <option value="">—</option>{['M', 'S', 'C', 'W'].map(v => <option key={v}>{v}</option>)}
              </select></td>)}
          </tr>)}</tbody>
        </table>
      </div>
      {!payload && <p className="text-xs mt-4 text-slate-900" role="status">
        {!confirmed ? 'Confirm the role weights to continue.' :
          roles.some(role => !(Number(weights[role]) > 0)) || Math.abs(roles.reduce((total,role) => total + Number(weights[role]),0)-1)>1e-6
            ? 'Use positive shares that total 1.' : 'Fill in each remaining rating to calculate.'}
      </p>}
      <button className="btn-primary mt-4" disabled={!payload || busy} onClick={() => run(rank)}>
        {busy ? 'Calculating…' : 'Calculate MoSCoW →'}</button>
    </section>}
    {step === 3 && <>
      <ReviewChart rows={rows} sources={sources} />
      <section className="card p-5 mb-6">
      <Link to="/dashboard" onClick={() => setSelectedId(result.session_id)} className="btn-primary inline-block text-sm mb-3 sm:float-right">View in Dashboard →</Link>
      <p className="eyebrow">Saved baseline</p>
      <h2 className="text-lg font-bold">MoSCoW ranking</h2>
      <p className="text-sm text-slate-500 mb-5">Scores are relative to the highest weighted score. Tied scores carry equal priority.</p>
      <ResultsChart method="moscow" results={result.results} />
      <div className="flex flex-wrap gap-2 mt-6">
        {Object.entries(result.csv).map(([name, text]) => <button key={name} className="btn-secondary text-sm"
          onClick={() => download(name + '.csv', text)}>↓ {name}.csv</button>)}
        <button className="btn-secondary text-sm" onClick={() =>
          download('review.json', JSON.stringify({ origin, ...payload, review: rows, results: result.results }, null, 2))}>↓ review.json</button>
      </div>
      <div className="mt-5 border-t pt-4">
        <button className={link} disabled={busy || !example.ai_available} onClick={() => run(explain)}>
          {busy ? 'Generating…' : example.ai_available ? 'Send ranking to Gemini for explanation' : 'Gemini explanation unavailable · No API key'}</button>
        {summary && <p className="text-sm mt-3">{summary}</p>}
      </div>
      {result.conflicts.length > 0 && <div className="grid gap-2 mt-4">
        <h3 className="font-semibold">Stakeholder disagreements</h3>
        {result.conflicts.map(c => <ConflictAlert key={c.alternative} conflict={c} />)}
      </div>}
    </section>
      {result.shares && <Scenario sessionId={result.session_id} baseline={result.results} shares={result.shares} />}
    </>}
    {step > 0 && <div className="flex flex-wrap justify-between gap-3 mt-5">
      <button className={link} disabled={busy} onClick={() => {
        if (step > 1 || window.confirm('Discard this review and return to feedback?')) go(step - 1)
      }}>← {steps[step - 1]}</button>
      {step !== 3 && <button className={link} onClick={() => download('draft-review.json', JSON.stringify({ origin, sources, rows, weights, confirmed }, null, 2))}>
        Download review in progress</button>}
    </div>}
  </main>
}
