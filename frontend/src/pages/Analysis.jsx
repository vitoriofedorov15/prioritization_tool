import { ranking } from './scores'
import ResultsChart from '../components/ResultsChart'
import ExampleFiles from '../components/ExampleFiles'
import MethodIcon from '../components/MethodIcon'
import Scenario from '../components/Scenario'
import { useState, useCallback, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { uploadFiles, analyzeMethod, getAiInterpretation, getAiConflicts } from '../api'
import { useApp } from '../context/AppContext'
import ConflictAlert from '../components/ConflictAlert'
import ChatPanel from '../components/ChatPanel'

const METHOD_INFO = {
  moscow: { name: 'MoSCoW', files: [
    { key: 'requirements_file', label: 'Requirements file', hint: 'Columns: Alternative, Criterion, Stakeholder, Rating' },
    { key: 'weights_file', label: 'Stakeholder weights file', hint: 'Columns: Stakeholder, Weight' },
  ]},
  topsis: { name: 'TOPSIS', files: [
    { key: 'data_file', label: 'Data file', hint: 'Columns: Alternative, [criteria...], Stakeholder Weight' },
  ]},
  kano: { name: 'Kano Model', files: [
    { key: 'data_file', label: 'Data file', hint: 'Columns: Alternative, Stakeholder, Functional, Dysfunctional, Weight' },
  ]},
  fuzzy_ahp_type1: { name: 'Fuzzy AHP Type-1', files: [
    { key: 'criteria_file', label: 'Criteria matrix', hint: 'Pairwise comparison matrix of criteria' },
    { key: 'alternatives_file', label: 'Alternatives ratings', hint: 'Columns: Alternative, Expert, [criteria...]' },
    { key: 'weights_file', label: 'Expert weights', hint: 'Columns: Expert, Weight' },
  ]},
  fuzzy_ahp_type2: { name: 'Fuzzy AHP Type-2', files: [
    { key: 'data_file', label: 'Data file', hint: 'Columns: Expert, Weight, [criteria pairs...]' },
  ]},
  fuzzy_topsis: { name: 'Fuzzy TOPSIS', files: [
    { key: 'data_file', label: 'Ratings matrix', hint: 'Columns: Alternative, [criteria with linguistic ratings]' },
    { key: 'scale_file', label: 'Rating scale', hint: 'Columns: Expert Rating, Trapezoidal Number' },
  ]},
  intuitionistic_topsis: { name: 'Intuitionistic TOPSIS', files: [
    { key: 'data_file', label: 'Ratings matrix', hint: 'Columns: Alternative, [criteria with linguistic ratings]' },
    { key: 'scale_file', label: 'IFS scale', hint: 'Columns: Expert Rating, Membership Degree, Non-membership Degree, Hesitancy Degree' },
  ]},
  fuzzy_delphi: { name: 'Fuzzy Delphi', files: [
    { key: 'data_file', label: 'Data file', hint: 'Columns: Alternative, Expert, Expert Weight, [criteria...]' },
  ]},
  intuitionistic_delphi: { name: 'Intuitionistic Delphi', files: [
    { key: 'data_file', label: 'Data file (IFS)', hint: 'Columns: Alternative, Expert, Expert Weight, [criteria as (μ,ν,π) tuples]' },
  ]},
}

function DropZone({ fileKey, label, hint, value, onChange }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onChange(fileKey, file)
  }, [fileKey, onChange])

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-4 min-w-0 text-center cursor-pointer transition-colors ${
        dragging ? 'border-blue-400 bg-blue-50' : value ? 'border-green-400 bg-green-50' : 'border-slate-300 hover:border-blue-300 hover:bg-slate-50'
      }`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={(e) => { if (e.target.files[0]) onChange(fileKey, e.target.files[0]); e.target.value = '' }}
      />
      {value ? (
        <div className="flex items-center justify-center gap-2 text-green-700">
          <span className="text-xl">✓</span>
          <div className="text-left min-w-0">
            <p className="font-medium text-sm break-all">{value.name}</p>
            <p className="text-xs text-green-600">{(value.size / 1024).toFixed(1)} KB</p>
          </div>
        </div>
      ) : (
        <>
          <p className="text-slate-500 text-sm font-medium mb-1">{label}</p>
          <p className="text-slate-500 text-xs">{hint}</p>
          <p className="text-blue-700 text-xs mt-2">Drag & drop or click to browse</p>
        </>
      )}
    </div>
  )
}

export default function Analysis({ method }) {
  const navigate = useNavigate()
  const { addSession, setSelectedId } = useApp()

  const info = METHOD_INFO[method]

  const [uploadedFiles, setUploadedFiles] = useState({})
  const [sessionId, setSessionId] = useState(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [shares, setShares] = useState(null)
  const [results, setResults] = useState(null)
  const [conflicts, setConflicts] = useState([])
  const [aiSummary, setAiSummary] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)

  const runId = useRef(0)
  const rankingPanel = useRef(null)
  useEffect(() => {
    if (status === 'done' && rankingPanel.current?.getClientRects().length) {
      rankingPanel.current.scrollIntoView()
    }
  }, [status, sessionId])

  const handleFileChange = (key, file) => {
    runId.current++
    setUploadedFiles((prev) => ({ ...prev, [key]: file }))
    setSessionId(null)
    setStatus('idle')
  }

  const allFilesSelected = info?.files.every((f) => uploadedFiles[f.key])

  const handleCalculate = async () => {
    const run = ++runId.current
    setError(null)
    setAiSummary(null)
    setAiLoading(false)
    setStatus('uploading')
    try {
      const uploadRes = await uploadFiles(method, uploadedFiles)
      if (run !== runId.current) return
      const sid = uploadRes.session_id
      setSessionId(sid)
      setStatus('calculating')

      const analysisRes = await analyzeMethod(method, sid)
      if (run !== runId.current) return
      setShares(analysisRes.shares)
      setResults(analysisRes.results)
      setConflicts(analysisRes.conflicts || [])
      setStatus('done')

      addSession({
        session_id: sid,
        method,
        method_name: info.name,
        results: analysisRes.results,
        shares: analysisRes.shares,
        conflicts: analysisRes.conflicts || [],
      })

      setAiLoading(true)
      try {
        const [interpRes, conflictRes] = await Promise.all([
          getAiInterpretation(sid),
          analysisRes.conflicts?.length ? getAiConflicts(sid) : Promise.resolve({ conflicts: [] }),
        ])
        if (run !== runId.current) return
        setAiSummary(interpRes.summary || interpRes.error)
        if (conflictRes.conflicts?.length) setConflicts(conflictRes.conflicts)
      } catch {
        if (run === runId.current) setAiSummary('AI insights are temporarily unavailable.')
      } finally {
        if (run === runId.current) setAiLoading(false)
      }
    } catch (e) {
      if (run !== runId.current) return
      const detail = e.response?.data?.detail
      setError(typeof detail === 'string' ? detail : 'Could not calculate. Check your CSV format and API connection.')
      setStatus('error')
    }
  }

  if (!info) {
    return <div className="p-10 text-center text-slate-500">Unknown method: {method}</div>
  }

  return (
    <div className="flex flex-col xl:flex-row flex-1 min-h-0">
      <div className="flex-1 min-w-0">
        <div className="workspace">
          {/* Header */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button onClick={() => navigate('/methods')} className="text-slate-500 hover:text-slate-600 text-sm">← Back</button>
            <span className="text-slate-300">|</span>
            <MethodIcon method={method} />
            <h1 className="text-2xl font-semibold text-slate-900">{info.name}</h1>
            <Link to={'/info?method=' + method + '#explorer'} className="ml-auto text-sm text-blue-700 hover:underline">Learn more</Link>
          </div>

          {/* Upload section */}
          <div className="card p-4 sm:p-5 mb-6">
            <h2 className="font-semibold text-slate-700 mb-4">Input files</h2>
            <ExampleFiles method={method} fields={info.files} disabled={status === 'uploading' || status === 'calculating'}
              onLoad={files => {
                if (Object.keys(uploadedFiles).length && !window.confirm('Replace the selected files with sample inputs?')) return
                runId.current++
                setUploadedFiles(files)
                setSessionId(null)
                setError(null)
                setStatus('idle')
                setAiLoading(false)
              }} />
            <div className={`grid gap-4 ${info.files.length === 1 ? 'grid-cols-1' : info.files.length === 2 ? 'sm:grid-cols-2' : 'lg:grid-cols-3'}`}>
              {info.files.map((f) => (
                <DropZone
                  key={f.key}
                  fileKey={f.key}
                  label={f.label}
                  hint={f.hint}
                  value={uploadedFiles[f.key]}
                  onChange={handleFileChange}
                />
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                className="btn-primary px-8 py-2.5 text-base"
                disabled={!allFilesSelected || status === 'uploading' || status === 'calculating'}
                onClick={handleCalculate}
              >
                {status === 'uploading' ? 'Uploading…' :
                 status === 'calculating' ? 'Calculating…' :
                 'Calculate'}
              </button>
              {!allFilesSelected && (
                <span className="text-sm text-slate-500">
                  Upload {info.files.length === 1 ? 'the file' : 'all files'} to run analysis
                </span>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500">When Gemini is configured, calculation also sends result labels, scores and conflicts to Google for analysis.</p>
            {error && (
              <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
                <strong>Error:</strong> {error}
              </div>
            )}
          </div>

          {/* Results */}
          {status === 'done' && results && (
            <>
              <section className="mb-6" ref={rankingPanel}>
                <div className="flex flex-wrap gap-3 justify-between items-center mb-3">
                  <h2 className="font-semibold text-xl">Requirement ranking</h2>
                  <Link to="/dashboard" onClick={() => setSelectedId(sessionId)} className="btn-primary text-sm">View in Dashboard →</Link>
                </div>
                <ResultsChart key={sessionId} results={results} method={method} />
              </section>
              <details className="mb-6">
                <summary className="cursor-pointer font-medium text-sm text-blue-700">All interpretations</summary>
                <dl className="text-sm mt-2">
                  {ranking(results).map(row => <div className="grid gap-1 sm:grid-cols-2 py-2 border-b" key={row.name}>
                    <dt className="font-medium break-words">#{row.rank} · {row.name}</dt>
                    <dd className="text-slate-600 break-words">{row.comment}</dd>
                  </div>)}
                </dl>
              </details>
              {shares && <Scenario key={sessionId} sessionId={sessionId} baseline={results} shares={shares} />}
              {conflicts.length > 0 && (
                <div className="mb-6">
                  <h2 className="font-semibold text-slate-700 mb-3">Stakeholder disagreements</h2>
                  <div className="flex flex-col gap-3">
                    {conflicts.map((c, i) => (
                      <ConflictAlert key={i} conflict={c} />
                    ))}
                  </div>
                </div>
              )}

              <div className={`card p-4 sm:p-5 mb-6 border-l-4 border-l-blue-400 ${aiLoading ? 'animate-pulse' : ''}`}>
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="font-semibold text-blue-700">AI Interpretation</h2>
                  {aiLoading && <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">analyzing...</span>}
                </div>
                {aiSummary ? (
                  <p className="text-slate-600 text-sm leading-relaxed">{aiSummary}</p>
                ) : aiLoading ? (
                  <div className="h-16 bg-slate-50 rounded-lg flex items-center justify-center">
                    <span className="text-slate-500 text-sm">Generating analysis...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-500 text-sm">
                    <span>AI unavailable — set <code className="bg-slate-100 px-1 rounded">GEMINI_API_KEY</code> to enable automatic insights</span>
                  </div>
                )}
              </div>

            </>
          )}
        </div>
      </div>

      {status === 'done' && <ChatPanel key={sessionId} sessionId={sessionId} />}
    </div>
  )
}
