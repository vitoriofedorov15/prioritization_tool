import { useEffect, useMemo, useState } from 'react'
import { intakeRequest } from '../api'
import { compareRows } from '../pages/duplicates'
import ScoreBar from './ScoreBar'

export function useDuplicateReview(rows, threshold, separate) {
  const [lookup, setLookup] = useState(null)
  const active = rows.filter(r => r.status !== 'rejected' && r.description.trim())
  const inputs = active.length > 1 ? JSON.stringify(active.map(({id,description})=>({id,description}))) : ''
  useEffect(() => {
    if (!inputs) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const {neighbors} = await intakeRequest('similarity',
          {items: JSON.parse(inputs), threshold:-1, k:10}, controller.signal)
        if (!controller.signal.aborted) setLookup({inputs, neighbors})
      } catch {
        if (!controller.signal.aborted) setLookup({inputs, offline:true})
      }
    }, 200)
    return () => { clearTimeout(timer); controller.abort() }
  }, [inputs])
  const result = lookup?.inputs === inputs ? lookup : null
  const comparing = !!inputs && !result
  const matches = useMemo(() => compareRows(rows, result?.neighbors, threshold, separate),
    [rows, result, threshold, separate])
  return { ...matches, comparing, offline:result?.offline, total:active.length }
}

export function DuplicateReview({ matches, threshold, setThreshold, merge, keep, reset, separated, sample = false }) {
  const { groups, byId, comparing, offline, total } = matches
  const [choice, setChoice] = useState(null)
  const group = groups[0]
  const target = group?.find(d=>d.id===choice) || group?.[0]
  if (total < 2) return null
  return <section className="card p-4 sm:p-5 mb-5" aria-label="Duplicate review">
    <div className="flex flex-wrap gap-3 justify-between items-center">
      <div>
        <h2 className="font-semibold">Duplicate review</h2>
        <p className="text-sm text-slate-600 mt-1" role="status">{comparing ? 'Comparing drafts…' :
          groups.length ? groups.length + ' suggested ' + (groups.length===1 ? 'merge' : 'merges') + ' · ' + total + ' drafts → ' +
          (total - groups.reduce((n,g)=>n + g.length - 1,0)) + ' if combined' : 'No unresolved groups at this threshold.'}</p>
      </div>
      <label className="text-sm font-medium flex flex-wrap items-center gap-3">
        <span className="tabular-nums">Minimum similarity {threshold.toFixed(2)}</span>
        <input type="range" min="0" max="1" step="0.01" value={threshold}
          onChange={e=>setThreshold(Number(e.target.value))} />
      </label>
    </div>
    <p className="text-xs leading-5 text-slate-600 mt-2">
      {!sample && (offline ? 'MiniLM unavailable. Using word overlap only.' : 'Matches use local MiniLM similarity and shared wording.')}
      {' '}Raise the threshold for fewer suggestions. Check different actions, limits and opposing rules separately.
    </p>
    {!comparing && group && <div className="mt-4 border-t pt-4">
      <fieldset>
        <legend className="font-semibold text-sm">{group.length} drafts → 1 requirement · Choose the wording to keep</legend>
        {group.map(row=>{
          const pair = byId.get(target.id).get(row.id)
          return <label key={row.id} className={'flex gap-3 items-start p-3 mt-2 rounded-lg text-sm cursor-pointer ' +
            (row===target ? 'bg-blue-50' : 'bg-slate-50')}>
            <input type="radio" name="merge-wording" className="mt-1" checked={row===target} onChange={()=>setChoice(row.id)} />
            <span className="min-w-0 flex-1 break-words">
              <strong>{row.title || 'Untitled'}</strong>
              <span className="block text-xs text-slate-600 my-1">{row.originals.map(d=>d.source_id + ' · ' + d.stakeholder_role).join(' / ')}</span>
              {row.description}
            </span>
            {pair && <span className="w-16 shrink-0 text-right text-xs tabular-nums">
              {pair.exact ? 'Exact' : pair.score.toFixed(3)}
              <span className="block mt-2"><ScoreBar compact value={pair.score} maximum={1} threshold={threshold}/></span>
            </span>}
          </label>
        })}
      </fieldset>
      <div className="flex flex-wrap gap-3 mt-4 text-sm">
        <button className="btn-primary" onClick={()=>merge(target,group)}>Merge {group.length} into one</button>
        <button className="btn-secondary" onClick={()=>keep(group)}>Keep separate</button>
      </div>
      <p className="text-xs mt-2 text-slate-600">Keeps all source quotes. {!sample && 'Approve and rate the combined requirement once. '}You can split it again.</p>
    </div>}
    {separated && <button className="mt-3 text-blue-700 text-sm hover:underline" onClick={reset}>Recheck drafts kept separate</button>}
  </section>
}
