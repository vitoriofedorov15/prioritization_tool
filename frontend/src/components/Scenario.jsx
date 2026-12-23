import ScoreBar from './ScoreBar'
import { useEffect, useState } from 'react'
import { simulateWeights } from '../api'
import { ranking } from '../pages/scores'

const pct = n => Number((100 * n).toFixed(1)) + '%'

export default function Scenario({ sessionId, baseline, shares }) {
  const [role, setRole] = useState('Risk' in shares ? 'Risk' : Object.keys(shares)[0])
  const [target, setTarget] = useState(null)
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const share = target ?? shares[role]
  useEffect(() => {
    setError('')
    if (target === null) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await simulateWeights(sessionId, role, target, controller.signal)
        if (!controller.signal.aborted) setPreview(response)
      } catch {
        if (!controller.signal.aborted) setError('Could not simulate this change. Run the analysis again.')
      }
    }, 140)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [sessionId, role, target])
  function adjust(value) {
    setPreview(null)
    setTarget(value)
  }
  const scores = preview?.results || baseline
  const items = ranking(scores)
  const ranks = new Map(ranking(baseline).map(row => [row.name, row.rank]))
  const changed = items.filter(row => ranks.get(row.name) !== row.rank).length
  return <section className="card p-5 mb-6">
    <div className="flex items-center gap-2 justify-between">
      <div><p className="eyebrow">Weight sensitivity</p><h2 className="font-bold text-lg">What changes the ranking?</h2></div>
      <button className="btn-secondary text-xs" onClick={() => adjust(null)}>Reset</button>
    </div>
    <p className="text-sm mt-1 text-slate-500">Shift one stakeholder’s influence. The others keep their relative shares. Your saved ranking stays unchanged.</p>
    <div className="flex items-center gap-3 flex-wrap my-4">
      <select aria-label="Stakeholder to vary" className="border border-slate-200 bg-white rounded-lg p-2 text-sm max-w-full" value={role}
        onChange={e => { setRole(e.target.value); adjust(null) }}>
        {Object.keys(shares).map(key => <option key={key}>{key}</option>)}
      </select>
      <input className="flex-1 min-w-24 accent-slate-600" aria-label="Scenario weight" type="range" min="1" max="99"
        value={Math.round(share * 100)} onChange={e => adjust(Number(e.target.value) / 100)} />
      <strong className="tabular-nums text-blue-700">{pct(share)}</strong>
      <button className="text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg py-2 px-3" onClick={() => adjust(0.65)}>Try 65%</button>
    </div>
    <div className="text-xs text-slate-500 mb-3 flex gap-3 flex-wrap">
      {Object.entries(preview?.weights || shares).map(([key, value]) => <span key={key}>{key} {pct(value)}</span>)}
    </div>
    <div role="status" className="flex justify-between gap-2 flex-wrap bg-slate-50 rounded-lg p-3 text-xs">
      <strong>{error || (target !== null && !preview ? 'Recalculating…' : changed + ' of ' + items.length + ' changed rank')}</strong>
      <div className="flex gap-4"><span className="text-slate-800">● Original</span><span className="text-blue-700">● Scenario</span></div>
    </div>
    <div className="max-h-96 overflow-auto">
      {items.map(({name: key, rank}) => {
        const change = ranks.get(key) - rank
        return <div key={key} className="grid gap-3 items-center py-3 border-b border-slate-100 text-sm"
          style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(60px, 1fr) 44px 36px' }}>
          <div className="break-words"><span className="text-slate-500 text-xs">#{rank} </span>{key.replace(/^R-[a-f0-9]{12} · /,'')}</div>
          <div title={'Original ' + baseline[key].score + ' → Scenario ' + scores[key].score}>
            <div className="h-1.5 bg-slate-600 rounded" style={{width: baseline[key].score + '%'}} />
            <div className="mt-1"><ScoreBar compact value={scores[key].score} /></div>
          </div>
          <div className="text-right text-xs tabular-nums"><div className="text-slate-500">{baseline[key].score.toFixed(1)}</div><strong>{scores[key].score.toFixed(1)}</strong></div>
          <span className={change > 0 ? 'text-blue-700' : change < 0 ? 'text-slate-700' : 'text-slate-500'}>
            {change ? (change > 0 ? '↑ ' : '↓ ') + Math.abs(change) : '–'}</span>
        </div>
      })}
    </div>
    <p className="mt-3 text-xs text-slate-500">Each scenario is normalized to its own highest score. Arrows show rank changes. Ties share a rank.</p>
  </section>
}
