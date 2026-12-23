import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyBatches, extractBatches, extractionResult } from '../src/pages/extraction.js'
import { readUpload, readFeedback, saveExtraction, writtenDrafts, importedRows } from '../src/pages/intakeFile.js'

const sources = Array.from({length:30}, (_, i) => ({
  source_id:'P' + i, stakeholder_role:'Product', text:'Test request ' + i,
}))
const ratings = {Product:'M', Operations:'S', Risk:'C'}
const feedback = readFeedback(JSON.stringify({
  weights:{Product:0.5, Operations:0.3, Risk:0.2},
  sources:sources.map(s => ({ ...s, title:s.text, ratings })),
}))
const drafts = await writtenDrafts(feedback)
const reply = part => ({ model:'demo', requirements:drafts.filter(d=>part.some(s=>s.source_id===d.source_id)) })
const failed = (detail='Gemini unavailable (HTTP 503).') =>
  Object.assign(new Error('Failure'),{response:{status:502,data:{detail}}})
const options = {sources, consent:true, batches:emptyBatches(sources), sleep:async()=>{}, update:()=>{}}

test('retries only the busy batch and preserves all 30 evidence IDs in order', async () => {
  const calls = [], delays = []
  const result = await extractBatches({...options, sleep:async ms=>delays.push(ms),
    request:async (path, body) => {
      assert.equal(path,'extract')
      assert.equal(body.consent,true)
      assert.equal(body.sources.length,5)
      calls.push(body.sources[0].source_id)
      if (calls.length === 2 || calls.length === 3) throw failed()
      return reply(body.sources)
    }})
  assert.deepEqual(calls,['P0','P5','P5','P5','P10','P15','P20','P25'])
  assert.deepEqual(delays,[2000,5000])
  assert.deepEqual(result.requirements,drafts)
})

test('503 exhaustion pauses, restores from JSON, asks for consent and skips all completed batches', async () => {
  let saved
  const calls = []
  await assert.rejects(extractBatches({...options, update:b=>{ saved=b },
    request:async (_, body) => {
      calls.push(body.sources[0].source_id)
      if (calls.length > 4) throw failed()
      return reply(body.sources)
    }}), /Batch 5 of 6 paused/)
  assert.equal(calls.length,7)
  const file=saveExtraction(JSON.stringify(sources),saved)
  const {batches}=await readUpload(file)
  assert.equal(extractionResult(batches).requirements.length,20)
  const resumed={...options,batches, request:async (_,body)=>{
    calls.push(body.sources[0].source_id)
    return reply(body.sources)
  }}
  await assert.rejects(extractBatches({...resumed,consent:false}),/permission/)
  const result=await extractBatches(resumed)
  assert.deepEqual(calls.slice(7),['P20','P25'])
  assert.deepEqual(result.requirements,drafts)
})

test('restored drafts start pending and mismatched or forged evidence is rejected',async()=>{
  const batches=emptyBatches(sources).map((_,i)=>reply(sources.slice(i*5,i*5+5)))
  const data=saveExtraction(JSON.stringify(sources),batches)
  const valid=await readUpload(data)
  assert.ok(importedRows(extractionResult(valid.batches).requirements,new Map()).every(r=>r.status==='pending'))
  for (const edit of [d=>{d.batches.reverse()},d=>{d.batches[0].requirements[0].evidence_quote='wrong'},
    d=>{d.batches[0].requirements[0].description='changed'},d=>{d.batches[0].requirements[0].approved=true},
    d=>{d.batches[0].requirements.push(d.batches[0].requirements[0])}]) {
    const file=JSON.parse(data)
    edit(file)
    await assert.rejects(readUpload(JSON.stringify(file)), /Invalid extraction/)
  }
})

test('do not retry rate limits, credentials or validation errors, even behind a 502',async()=>{
  for(const reason of ['Gemini rate limit reached. Try again later.', 'Gemini unavailable (HTTP 403).',
    'Gemini returned invalid fields or unverified evidence.']) {
    let calls=0
    await assert.rejects(extractBatches({...options,request:async()=>{calls++;throw failed(reason)}}))
    assert.equal(calls,1)
  }
  assert.throws(()=>extractionResult([{model:'demo',requirements:Array(61).fill(drafts[0])}]), /60 drafts/)
})
