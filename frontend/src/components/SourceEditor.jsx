import { useState } from 'react'
import { roles } from '../pages/review'

function parse(text) {
  try {
    const data = JSON.parse(text)
    if (!Array.isArray(data) || data.some(item => !item ||
        typeof item.source_id !== 'string' || typeof item.text !== 'string' ||
        !roles.includes(item.stakeholder_role))) return null
    return data
  } catch { return null }
}

export default function SourceEditor({ raw, priorities, onChange, disabled }) {
  const [json, setJson] = useState(false)
  const sources = priorities?.sources ?? parse(raw)
  function save(list) { onChange(JSON.stringify(list, null, 2)) }
  function update(i, changes) { save(sources.map((s, j) => i === j ? { ...s, ...changes } : s)) }
  function add() {
    let n = 1
    while (sources.some(s => s.source_id === 'S' + n)) n++
    save([...sources, { source_id: 'S' + n, stakeholder_role: 'Product', text: '' }])
  }

  return <fieldset disabled={disabled}>
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="font-semibold">Stakeholder feedback</h2>
      <div className="flex bg-slate-100 p-1 rounded-lg">
        {['Messages', 'JSON'].map((label, i) => <button key={label} aria-pressed={json === !!i}
          onClick={() => setJson(!!i)} disabled={!sources && !i}
          className={'text-xs font-semibold px-3 py-1.5 rounded-md ' + (json === !!i ? 'bg-white shadow-sm' : 'text-slate-500')}>{label}</button>)}
      </div>
    </div>
    {json || !sources ? <>
      <textarea aria-label="Stakeholder messages in JSON" className="w-full rounded-lg p-3 border font-mono text-sm" rows={14}
        spellCheck={false} value={raw} onChange={e => onChange(e.target.value)} />
    </> : priorities ? <div className="max-h-72 overflow-auto divide-y border rounded-lg">
      {sources.map(source => {
        const { title, ratings } = priorities.priorities.get(source.source_id)
        return <article className="p-3 text-sm" key={source.source_id}>
          <div className="text-xs text-slate-600 mb-1">{source.source_id} · {source.stakeholder_role}</div>
          <strong>{title}</strong>
          <p className="my-1">{source.text}</p>
          <p className="text-xs text-slate-600">{roles.map(role => role + ' ' + ratings[role]).join(' · ')}</p>
        </article>
      })}
    </div> : <>
      <div className="max-h-[410px] overflow-auto space-y-3 pr-1">
        {sources.map((s,i) => <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <div className="flex gap-2 items-center mb-2 text-sm">
            <input aria-label={'Source ID ' + (i+1)} className="font-mono text-xs border p-1.5 rounded-md w-20" maxLength={48}
              value={s.source_id} onChange={e => update(i, {source_id:e.target.value})} />
            <select className="text-xs font-semibold text-blue-900 bg-blue-100 p-1.5 rounded-md" aria-label={'Role ' + (i+1)}
              value={s.stakeholder_role} onChange={e => update(i, { stakeholder_role:e.target.value })}>
              {roles.map(role => <option key={role}>{role}</option>)}
            </select>
            <button className="ml-auto text-xs text-slate-500 hover:text-red-700" aria-label={'Remove ' + s.source_id}
              onClick={() => save(sources.filter((_, j) => j !== i))}>Remove</button>
          </div>
          <textarea aria-label={'Feedback ' + (i+1)} rows={2} className="w-full bg-transparent text-sm block p-1"
            value={s.text} maxLength={2000} placeholder="What does this stakeholder need?" onChange={e => update(i, { text:e.target.value })} />
        </div>)}
      </div>
      <div className="flex gap-3 my-3 justify-between items-center text-sm">
        <button className="font-semibold text-blue-700" onClick={add} disabled={sources.length>=30}>+ Add message</button>
        <span className="text-slate-500 text-xs">{sources.length} / 30 messages</span>
      </div>
    </>}
  </fieldset>
}
