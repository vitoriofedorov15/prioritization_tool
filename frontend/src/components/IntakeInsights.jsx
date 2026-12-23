import ScoreBar from './ScoreBar'
import { useState } from 'react'
import { intakeRequest } from '../api'

export function ReviewChart({ rows, sources }) {
  const groups = [
    ['Pending', 'pending', '#94a3b8'], ['Approved', 'approved', '#05825f'], ['Rejected', 'rejected', '#c84847'],
  ].map(([label, status, color]) => ({label, color, count: rows.filter(r => r.status === status).length}))
  const accepted = rows.filter(r => r.status === 'approved')
  const covered = new Set(accepted.flatMap(r => r.originals.map(item => item.source_id)))
  const total = rows.reduce((a,r) => a + r.originals.length, 0)
  return <section className="card grid sm:grid-cols-2 gap-6 p-5 mb-5">
    <div>
      <p className="eyebrow">Review progress</p>
      <h2 className="font-semibold">{total} original drafts · {total-rows.length} merged</h2>
      <div className="flex overflow-hidden h-2.5 rounded-sm my-3" aria-hidden="true">
        {groups.map(g => <div key={g.label} className="transition-all" style={{width:100*g.count/rows.length+'%',background:g.color}}/>)}
      </div>
      <div className="flex gap-3 text-xs flex-wrap">{groups.map(g =>
        <span key={g.label}><span style={{color:g.color}}>● </span>{g.count} {g.label}</span>)}</div>
    </div>
    <div>
      <p className="eyebrow">Sources in approved requirements</p>
      {['Product','Operations','Risk'].map(role => {
        const all = sources.filter(s => s.stakeholder_role === role)
        const n = all.filter(s => covered.has(s.source_id)).length
        return all.length > 0 && <div key={role} className="flex items-center text-xs gap-3 mt-2">
          <span className="w-20">{role}</span><div className="flex-1"><ScoreBar value={n} maximum={all.length} /></div><span className="tabular-nums">{n} / {all.length}</span></div>
      })}
    </div>
  </section>
}

export function PairCheck({ current, other, available }) {
  const [analysis, setAnalysis] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const item = ({ id, description }) => ({ id, description })
  async function compare() {
    setBusy(true)
    setError('')
    try {
      setAnalysis(await intakeRequest('compare', {left:item(current), right:item(other), consent:true}))
    } catch (e) {
      const detail = e.response?.data?.detail
      setError(typeof detail === 'string' && /HTTP 50[0234]/.test(detail)
        ? 'Gemini is temporarily unavailable. Try again in a moment or review both drafts manually. Your edits are safe.'
        : typeof detail === 'string' ? detail : 'Comparison unavailable. Check the original wording.')
    } finally { setBusy(false) }
  }
  if (!available) return null
  return <div className="my-3 border-t border-slate-200 pt-3">
    {!analysis ? <>
      <p className="text-sm font-medium mb-2">Do these drafts ask for the same thing?</p>
      <button className="btn-secondary text-sm" disabled={busy} onClick={compare}>
        {busy ? 'Comparing…' : 'Compare with Gemini'}</button>
      <p className="text-xs text-slate-500 mt-1">Sends both descriptions to Google. Charges may apply.</p>
    </> : <div className={'p-3 rounded-lg text-sm ' + (analysis.relationship === 'contradiction' ? 'bg-red-50 text-red-900 border-l-4 border-red-500' : analysis.relationship === 'duplicate' ? 'bg-emerald-50 text-emerald-950 border-l-4 border-emerald-500' : 'bg-slate-50 text-slate-950 border-l-4 border-slate-600')}>
      <p className="font-bold capitalize">Gemini · {analysis.relationship === 'duplicate' ? 'Possible duplicate' : analysis.relationship}</p>
      <p className="my-2">{analysis.reason}</p>
      <p className="text-xs">Current · “{analysis.left_quote}”</p>
      <p className="text-xs">Candidate · “{analysis.right_quote}”</p>
      <p className="mt-2 font-medium">{analysis.question}</p>
    </div>}
    {error && <p role="alert" className="text-sm mt-2 text-red-700">{error}</p>}
  </div>
}
