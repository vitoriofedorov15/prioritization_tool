import { barStyle } from '../pages/scores'

export default function ScoreBar({ value, maximum = 100, threshold, compact = false }) {
  return <span aria-hidden="true" className={'meter relative block rounded-sm bg-slate-100 ' + (compact ? 'h-1.5' : 'h-2.5')}>
    <span className="block rounded-sm h-full transition-all" style={barStyle(value, maximum)} />
    {threshold != null && <span className="absolute -top-1 -bottom-1 border-l-2 border-dashed border-slate-600"
      style={{ left: 100 * threshold / maximum + '%' }} />}
  </span>
}
