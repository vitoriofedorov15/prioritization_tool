import { useState } from 'react'

export default function ConflictAlert({ conflict }) {
  const [expanded, setExpanded] = useState(false)
  const hasExplanation = Boolean(conflict.ai_why || conflict.ai_resolution)
  const Header = hasExplanation ? 'button' : 'div'
  const isHard = conflict.type === 'hard'

  return (
    <div
      className={`border rounded-lg overflow-hidden ${
        isHard ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50'
      }`}
    >
      <Header
        aria-expanded={hasExplanation ? expanded : undefined}
        onClick={hasExplanation ? () => setExpanded(v => !v) : undefined}
        className="w-full flex flex-wrap items-start gap-3 p-4 text-left"
      >
        <span aria-hidden="true" className={'mt-1.5 h-2 w-2 rounded-full shrink-0 ' + (isHard ? 'bg-red-600' : 'bg-slate-500')} />
        <div className="flex-1 min-w-0">
          <p className={`font-semibold text-sm ${isHard ? 'text-red-800' : 'text-slate-800'}`}>
            {isHard ? 'Hard Conflict' : 'Soft Conflict'}: {conflict.alternative}
          </p>
          <p className={`text-xs mt-0.5 ${isHard ? 'text-red-700' : 'text-slate-800'}`}>
            {conflict.description}
          </p>
        </div>
        {hasExplanation && <span className={`text-xs flex-shrink-0 ${isHard ? 'text-red-700' : 'text-slate-800'}`}>
          {expanded ? '▲' : '▼'} AI explanation
        </span>}
      </Header>

      {hasExplanation && expanded && (
        <div className={`border-t px-4 py-3 ${isHard ? 'border-red-100 bg-red-50/80' : 'border-slate-100 bg-slate-50/80'}`}>
            <div className="flex flex-col gap-3">
              {conflict.ai_why && (
                <div>
                  <p className={`text-xs font-semibold mb-1 ${isHard ? 'text-red-700' : 'text-slate-700'}`}>
                    Possible cause
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">{conflict.ai_why}</p>
                </div>
              )}
              {conflict.ai_resolution && (
                <div>
                  <p className={`text-xs font-semibold mb-1 ${isHard ? 'text-red-700' : 'text-slate-700'}`}>
                    Suggested next step
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">{conflict.ai_resolution}</p>
                </div>
              )}
            </div>
        </div>
      )}
    </div>
  )
}
