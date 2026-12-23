// Each call stays within the backend's five-message Gemini batch.
export const batchSize = 5
const retryDelays = [2000, 5000]
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

export function emptyBatches(sources) {
  return Array(Math.ceil(sources.length / batchSize)).fill(null)
}

export function extractionResult(batches) {
  const saved = batches.filter(Boolean)
  const requirements = saved.flatMap(batch => batch.requirements)
  if (requirements.length > 60) throw new Error('More than 60 drafts. Split the input into smaller files.')
  return { requirements, model: [...new Set(saved.map(batch => batch.model))].join(', ') }
}

function temporary(error) {
  const status = error.response?.status
  const detail = error.response?.data?.detail
  // Older backends wrap upstream 5xx, rate limits and invalid output in a 502.
  // Never resend an invalid request, an unverified quote or a quota failure.
  if (detail) return /^Gemini unavailable \(HTTP 50[0234]\)\.?$/.test(detail)
  return [502, 503, 504].includes(status)
}

export async function extractBatches({ sources, consent, batches, request, update, sleep = wait }) {
  if (!consent) throw new Error('Confirm permission to send feedback to Gemini.')
  const saved = batches.slice()
  for (let i = 0; i < saved.length; i++) {
    if (saved[i]) continue
    const part = sources.slice(i * batchSize, (i + 1) * batchSize)
    const label = 'Batch ' + (i + 1) + ' of ' + saved.length
    for (let attempt = 0; ; attempt++) {
      update(saved.slice(), label + ' · Extracting…')
      let data
      try {
        data = await request('extract', { sources: part, consent })
      } catch (error) {
        if (!temporary(error)) throw error
        if (attempt === retryDelays.length) {
          throw new Error(label + ' paused. Gemini is temporarily unavailable. Resume later to retry only unfinished batches.')
        }
        const delay = retryDelays[attempt]
        update(saved.slice(), label + ' · Gemini busy. Retry ' + (attempt + 1) + ' of 2 in ' + delay / 1000 + 's…')
        await sleep(delay)
        continue
      }
      if (!Array.isArray(data?.requirements) || !data.model) throw new Error('Unexpected extraction response.')
      saved[i] = data
      extractionResult(saved)
      update(saved.slice(), '')
      break
    }
  }
  return extractionResult(saved)
}
