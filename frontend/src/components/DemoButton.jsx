import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { uploadFiles, analyzeMethod } from '../api'
import requirements from '../../../examples/fintech-quarter/moscow.csv?raw'
import baseline from '../../../examples/fintech-quarter/baseline-weights.csv?raw'
import riskFirst from '../../../examples/fintech-quarter/risk-first-weights.csv?raw'
import topsis from '../../../examples/fintech-quarter/topsis.csv?raw'

export default function DemoButton() {
  const navigate = useNavigate()
  const { addSession, setSelectedId } = useApp()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run() {
    setBusy(true)
    setError('')
    try {
      const completed = []
      for (const [method, title, inputs] of [
        ['moscow', 'MoSCoW · baseline', {requirements_file: requirements, weights_file: baseline}],
        ['moscow', 'MoSCoW · risk-first', {requirements_file: requirements, weights_file: riskFirst}],
        ['topsis', 'TOPSIS · equal criteria', {data_file: topsis}],
      ]) {
        const files = Object.fromEntries(Object.entries(inputs).map(([key, text]) =>
          [key, new File([text], key + '.csv', {type: 'text/csv'})]))
        const { session_id } = await uploadFiles(method, files)
        const result = await analyzeMethod(method, session_id)
        completed.push({ session_id, method_name: title, ...result, demo: true })
      }
      completed.forEach(addSession)
      setSelectedId(completed[0].session_id)
      navigate('/dashboard')
    } catch (e) {
      setError(e.response?.data?.detail || 'Could not run the demo. Check the API connection and try again.')
    } finally { setBusy(false) }
  }
  return <div>
    <button className="btn-demo" onClick={run} disabled={busy}>{busy ? 'Running analyses…' : 'Run fintech demo'}</button>
    {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
  </div>
}
