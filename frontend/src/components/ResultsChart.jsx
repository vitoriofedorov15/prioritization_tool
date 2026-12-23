import { useState } from 'react'
import { formatScore, ranking, scoreScale } from '../pages/scores'
import ScoreBar from './ScoreBar'

const label = name => name.replace(/^R-[a-f0-9]{12} · /, '')

export default function ResultsChart({ results, method, comparisons = [], limit }) {
  const [picked, setPicked] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const rows = ranking(results)
  if (!rows.length) return <p className="text-sm text-slate-500">No results.</p>
  const visible = limit && !expanded ? rows.slice(0, limit) : rows
  const selected = visible.find(item => item.name === picked) || visible[0]
  const max = scoreScale(method, rows)
  const comparison = comparisons.map(session => ({
    ...session, row: ranking(session.results).find(item => item.name === selected.name),
  })).filter(s => s.row)

  return <div className="score-list">
    <div className="score-line score-header" aria-hidden="true">
      <span>#</span><span>{method === 'fuzzy_ahp_type2' ? 'Criterion' : 'Requirement'}</span>
      <span>{method === 'fuzzy_ahp_type1' ? 'Relative to leader' : 'Scale · 0–' + max}</span>
      <span className="text-right">Score</span>
    </div>
    {visible.map(({name, rank, score}) =>
      <button key={name} type="button" className="score-line hover:bg-slate-50"
        aria-pressed={name === selected.name} onClick={() => setPicked(name)}>
        <span className="text-xs font-mono text-slate-500">{rank}</span>
        <span className="break-words">{label(name)}</span>
        <ScoreBar value={score} maximum={max} />
        <span className="text-right">{formatScore(method, score)}</span>
      </button>)}
    {limit && rows.length > limit && <button className="text-xs font-medium text-blue-700 mt-3 hover:underline"
      aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Show top ' + limit : 'Show all ' + rows.length + ' requirements'}
    </button>}
    <dl className="score-caption" aria-live="polite">
      <div><dt>Selected item</dt><dd>{label(selected.name)}</dd></div>
      {comparison.length > 1 ? comparison.map((s, i) => {
        const shift = comparison[0].row.rank - s.row.rank
        return <div key={s.session_id}>
          <dt>{s.method_name}</dt>
          <dd>#{s.row.rank} · {formatScore(s.method, s.row.score)} points
            {shift !== 0 && <span className="ml-2 text-xs font-semibold text-slate-800"
              aria-label={Math.abs(shift) + (shift > 0 ? ' places higher' : ' places lower') + ' than the first listed analysis'}>
              {shift > 0 ? '↑' : '↓'} {Math.abs(shift)}
            </span>}
          </dd>
        </div>
      }) : <div><dt>Interpretation</dt><dd>{selected.comment || 'Rank ' + selected.rank}</dd></div>}
    </dl>
  </div>
}
