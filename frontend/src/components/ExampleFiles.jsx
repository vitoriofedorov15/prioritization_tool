import { useEffect, useState } from 'react'
import { examplesForMethod } from '../api'

export default function ExampleFiles({ method, fields, onLoad, disabled }) {
  const [files, setFiles] = useState(null)
  const [error, setError] = useState(false)
  const [selected, setSelected] = useState(fields[0].key)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    examplesForMethod(method, controller.signal).then(setFiles).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [method])
  if (!files) return <p className="text-sm my-4">{error ? 'Examples unavailable. Check your API connection.' : 'Loading examples…'}</p>
  const file = files[selected]
  const load = () => onLoad(Object.fromEntries(Object.entries(files).map(([key, f]) =>
    [key, new File([f.text], f.name, { type: 'text/csv' })])))
  return <section className="mb-5 overflow-hidden rounded-lg border border-slate-200">
    <div className="flex items-center justify-between flex-wrap gap-3 p-4 bg-slate-50">
      <div>
        <h3 className="font-semibold text-sm">Example CSV files</h3>
        <p className="text-xs text-slate-500 mt-1">Preview the format or try a complete synthetic example.</p>
      </div>
      <button className="btn-secondary text-sm" disabled={disabled} onClick={load}>Use example files</button>
    </div>
    {fields.length > 1 && <div className="flex flex-wrap gap-1 px-3 pt-2">
      {fields.map(f => <button key={f.key} aria-pressed={selected === f.key}
        className={'text-xs font-medium px-2 py-2 rounded-md ' + (selected === f.key ? 'bg-blue-50 text-blue-800' : 'text-slate-600')}
        onClick={() => { setSelected(f.key); setExpanded(false) }}>{f.label}</button>)}
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
      <span className="break-all font-mono">{file.name} · {file.rows.length} rows</span>
      <a className="text-blue-700 font-semibold hover:underline" download={file.name}
        href={'data:text/csv;charset=utf-8,' + encodeURIComponent(file.text)}>Download CSV ↓</a>
    </div>
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-xs text-left whitespace-nowrap">
        <thead className="sticky top-0 bg-slate-100"><tr>{file.header.map(h => <th className="px-4 py-2" key={h}>{h}</th>)}</tr></thead>
        <tbody>{file.rows.slice(0, expanded ? undefined : 3).map((r, i) =>
          <tr key={i} className="border-t border-slate-100">{r.map((v, j) => <td key={j} className="px-4 py-2">{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {file.rows.length > 3 && <button className="text-xs text-blue-700 font-medium px-4 py-2" onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Show first 3 rows' : 'Show all ' + file.rows.length + ' rows'}</button>}
  </section>
}
