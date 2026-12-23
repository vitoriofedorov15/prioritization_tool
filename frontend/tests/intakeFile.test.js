import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readFeedback, importedRows, writtenDrafts } from '../src/pages/intakeFile.js'
import { exportPayload, mergeRows, revise } from '../src/pages/review.js'

const raw = readFileSync(new URL('../../examples/ai-intake/fintech-priorities.json', import.meta.url), 'utf8')
const file = readFeedback(raw)

test('rated JSON preserves all 36 ratings and never includes them in Gemini inputs', async () => {
  assert.equal(file.sources.length, 12)
  assert.deepEqual(file.weights, { Product:0.45, Operations:0.35, Risk:0.2 })
  for (const msg of file.sources) assert.deepEqual(Object.keys(msg), ['source_id','stakeholder_role','text'])
  const drafts = await writtenDrafts(file)
  const rows = importedRows(drafts, file.priorities)
  assert.ok(rows.every(r => r.status === 'pending'))
  assert.equal(exportPayload(file.sources, rows, file.weights, true), null)
  const approved = rows.map(r => ({ ...r, status:'approved' }))
  const data = exportPayload(file.sources, approved, file.weights, true)
  assert.deepEqual(data.decisions.map(r => r.ratings), JSON.parse(raw).sources.map(s => s.ratings))
  assert.equal(new Set(drafts.map(d => d.requirement_id)).size, 12)
  assert.ok(drafts.every(d => d.evidence_quote === d.description))
})

test('source IDs match reordered drafts and split, edited or merged rows require manual ratings', async () => {
  const [a,b] = await writtenDrafts(file)
  const rows = importedRows([b,a,{...a, requirement_id:'split'}], file.priorities)
  assert.deepEqual(rows[0].ratings, file.priorities.get(b.source_id).ratings)
  assert.deepEqual(rows.slice(1).map(r => r.ratings), [{},{}])
  assert.deepEqual(revise(rows[0], { title:'Change' }).ratings, {})
  assert.deepEqual(mergeRows(rows,rows[0].id,rows[1].id)[0].ratings, {})
})

test('plain arrays remain valid, with no imported priorities or weights', () => {
  const messages = readFeedback('\uFEFF' + JSON.stringify(file.sources))
  assert.deepEqual(messages.sources, file.sources)
  assert.equal(messages.weights,null)
  assert.equal(messages.priorities.size,0)
})

test('invalid file structure, duplicate IDs, wrong weights and partial ratings fail before extraction', () => {
  for (const change of [
    f=>f.weights.Risk=0.1, f=>f.sources[0].ratings.Product='A',
    f=>delete f.sources[1].ratings.Risk, f=>f.sources[0].stakeholder_role='Unknown',
    f=>f.sources[2].source_id=f.sources[1].source_id, f=>f.sources[0].text=' ',
    f=>f.sources[1].title='', f=>f.sources[0].text='t'.repeat(801), f=>f.consent=true
  ]) {
    const data = JSON.parse(raw)
    change(data)
    assert.throws(()=>readFeedback(JSON.stringify(data)))
  }
  for(const s of ['{','[]','null',JSON.stringify(Array(31).fill(file.sources[0]))])
    assert.throws(()=>readFeedback(s))
})
