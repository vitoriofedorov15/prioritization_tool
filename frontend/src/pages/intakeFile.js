import { roles, draftRow } from './review.js'
import { emptyBatches, extractionResult, batchSize } from './extraction.js'

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const only = (item, keys) => record(item) && Object.keys(item).every(k => keys.includes(k))
const byRole = (item, valid) => only(item, roles) && roles.every(role => valid(item[role]))

// Accept plain message arrays and files with one rated requirement per source.
export function readFeedback(raw) {
  let data
  try { data = JSON.parse(raw.replace(/^\uFEFF/, '')) }
  catch { throw new Error('Invalid JSON. Check the quotes, commas and brackets.') }
  const rated = !Array.isArray(data)
  if (rated && (!only(data, ['sources', 'weights']) || !Array.isArray(data.sources)))
    throw new Error('Use a message array or a priorities file with sources and weights.')
  const list = rated ? data.sources : data
  if (!list.length || list.length > 30) throw new Error('Provide 1 to 30 messages.')
  if (rated && (!byRole(data.weights, v => Number.isFinite(v) && v > 0) ||
      Math.abs(roles.reduce((sum, role) => sum + data.weights[role], 0) - 1) > 1e-6))
    throw new Error('Use positive Product, Operations and Risk weights totaling 1.')
  const priorities = new Map()
  const ids = new Set()
  const fields = ['source_id', 'stakeholder_role', 'text']
  const sources = list.map((item, index) => {
    const label = 'Message ' + (index + 1)
    if (!only(item, rated ? [...fields, 'title', 'ratings'] : fields))
      throw new Error(label + ' has an unexpected field or format.')
    const { source_id, stakeholder_role, text, title, ratings } = item
    if (typeof source_id !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(source_id) || ids.has(source_id))
      throw new Error(label + ' needs a unique ID of 1–48 letters, digits, underscores or hyphens.')
    ids.add(source_id)
    if (!roles.includes(stakeholder_role)) throw new Error(label + ' needs a Product, Operations or Risk role.')
    const max = rated ? 800 : 2000
    if (typeof text !== 'string' || !text.trim() || [...text.trim()].length > max)
      throw new Error(label + ' needs 1–' + max + ' characters of feedback.')
    if (rated) {
      if (typeof title !== 'string' || !title.trim() || [...title.trim()].length > 120)
        throw new Error(label + ' needs a title of 1–120 characters.')
      if (!byRole(ratings, v => ['M','S','C','W'].includes(v)))
        throw new Error(label + ' needs an M, S, C or W rating for each role.')
      priorities.set(source_id, { title:title.trim(), ratings })
    }
    // Only the three public message fields belong in the extraction request.
    return { source_id, stakeholder_role, text:text.trim() }
  })
  return { sources, priorities, weights: rated ? data.weights : null }
}

// Mirror services.intake.ground. The server rechecks the ID and quote on export.
async function draftId(sourceId, quote, description) {
  const key = new TextEncoder().encode([sourceId,quote,description].join('\0'))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', key))
  return 'R-' + Array.from(hash.slice(0,6), b => b.toString(16).padStart(2,'0')).join('')
}

export async function writtenDrafts({ sources, priorities }) {
  return Promise.all(sources.map(async ({source_id, stakeholder_role, text}) => {
    return { source_id, stakeholder_role, title:priorities.get(source_id).title, description:text,
      type:'unknown', evidence_quote:text, needs_review:false, requirement_id:await draftId(source_id, text, text) }
  }))
}

const format = 'intake-extraction-v1'
export function saveExtraction(raw, batches) {
  return JSON.stringify({ format, feedback:JSON.parse(raw), batches }, null, 2)
}

// Files can carry evidence, but never consent, ratings decisions or approvals.
export async function readUpload(text) {
  const data = JSON.parse(text.replace(/^\uFEFF/, ''))
  const saved = data?.format === format
  const raw = JSON.stringify(saved ? data.feedback : data, null, 2)
  const { sources } = readFeedback(raw)
  if (!saved) return { raw, batches:[] }
  const { batches } = data
  const invalid = new Error('Invalid extraction file. Check batch numbers, draft IDs and exact source quotes.')
  if (!Array.isArray(batches) || batches.length !== emptyBatches(sources).length) throw invalid
  const ids = new Set()
  for (const [i, batch] of batches.entries()) {
    if (batch === null) continue
    if (!Array.isArray(batch?.requirements) || typeof batch.model !== 'string' || !batch.model.trim() ||
        batch.model.length > 120 || batch.requirements.length + ids.size > 60) throw invalid
    const part = sources.slice(i * batchSize, (i + 1) * batchSize)
    for (const d of batch.requirements) {
      const source = part.find(s => s.source_id === d?.source_id)
      const valid = (s, n) => typeof s === 'string' && s.trim() && [...s].length <= n
      if (!source || d.stakeholder_role !== source.stakeholder_role || ids.has(d.requirement_id) ||
          !only(d, ['source_id','stakeholder_role','title','description','type','evidence_quote','needs_review','requirement_id']) ||
          !valid(d.title,120) || !valid(d.description,800) || typeof d.needs_review !== 'boolean' ||
          !['functional','non_functional','constraint','unknown'].includes(d.type) ||
          !valid(d.evidence_quote,2000) || !source.text.includes(d.evidence_quote) ||
          d.requirement_id !== await draftId(d.source_id,d.evidence_quote,d.description)) throw invalid
      ids.add(d.requirement_id)
    }
  }
  if (batches.every(Boolean) && !extractionResult(batches).requirements.length) throw invalid
  return { raw, batches }
}

export function importedRows(drafts, priorities) {
  return drafts.map(d => {
    const row = draftRow(d)
    const source = priorities.get(d.source_id)
    if (source && drafts.filter(r => r.source_id === d.source_id).length === 1)
      row.ratings = { ...source.ratings }
    return row
  })
}
