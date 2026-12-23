import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export async function uploadFiles(method, fileMap) {
  const form = new FormData()
  form.append('method', method)
  for (const [key, file] of Object.entries(fileMap)) {
    if (file) form.append(key, file)
  }
  const { data } = await api.post('/upload', form)
  return data
}

export async function analyzeMethod(method, sessionId) {
  const { data } = await api.post(`/analyze/${method}`, { session_id: sessionId })
  return data
}

export async function getAiInterpretation(sessionId) {
  const { data } = await api.post('/ai/interpret', { session_id: sessionId })
  return data
}

export async function getAiConflicts(sessionId) {
  const { data } = await api.post('/ai/conflicts', { session_id: sessionId })
  return data
}

export async function getSessionData(sessionId) {
  const { data } = await api.get(`/session/${sessionId}`)
  return data
}

export async function streamChat(sessionId, message, history, onChunk, onDone) {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, message, history }),
  })

  if (!response.ok || !response.body) throw new Error('Chat request failed')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let failed = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      pending += decoder.decode(value, { stream: !done })
      const lines = pending.split('\n')
      pending = done ? '' : lines.pop()
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const event = JSON.parse(line.slice(5))
        if (event.error) failed = true
        if (event.chunk) onChunk(event.chunk)
        if (event.done) {
          onDone(failed)
          return
        }
      }
      if (done) throw new Error('Incomplete chat stream')
    }
  } finally {
    await reader.cancel()
  }
}

export async function intakeExample() {
  return (await api.get('/requirements/example')).data
}

export async function intakeRequest(action, payload, signal) {
  return (await api.post('/requirements/' + action, payload, { signal })).data
}

export async function examplesForMethod(method, signal) {
  return (await api.get('/examples/' + method, { signal })).data
}

export async function simulateWeights(sessionId, stakeholder, share, signal) {
  return (await api.post('/scenario/moscow', { session_id: sessionId, stakeholder, share }, { signal })).data
}
