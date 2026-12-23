import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compareRows, separatePairs } from '../src/pages/duplicates.js'
import { readUpload } from '../src/pages/intakeFile.js'
import { draftRow, mergeGroup, revise, exportPayload } from '../src/pages/review.js'

const file = await readUpload(readFileSync(new URL('../../examples/ai-intake/verification-duplicate-check.json', import.meta.url), 'utf8'))
const original = file.batches[0].requirements.map(draftRow)
const sources = JSON.parse(file.raw)
const weights = {Product:0.45, Operations:0.35, Risk:0.2}
const approve = row => ({...row,status:'approved',ratings:{Product:'M',Operations:'S',Risk:'M'}})
const mock = (id, description, title='Check status') => draftRow({
  requirement_id:id, source_id:id, title, description, evidence_quote:description,
})
const matrix = (rows, score) => Object.fromEntries(rows.map((a,i)=>[a.id,rows.map((b,j)=>({
  id:b.id,score:typeof score==='function'?score(i,j):score
}))]))

test('two messages, three status claims, one rating, three quotes and two source IDs', () => {
  const rows=original.slice(0,3).map(approve)
  const { groups } = compareRows(rows, matrix(rows,0.64), 0.55)
  assert.deepEqual(groups,[rows])
  const merged=mergeGroup(rows, rows[1].id, groups[0].map(r=>r.id))
  assert.equal(merged.length,1)
  assert.equal(merged[0].title,'Track ID review progress')
  assert.equal(merged[0].status,'pending')
  assert.deepEqual(merged[0].ratings,{})
  assert.equal(exportPayload(sources,merged,weights,true),null)
  const payload=exportPayload(sources,merged.map(approve),weights,true)
  assert.equal(payload.decisions.length,1)
  const quotes=payload.decisions[0].originals
  assert.deepEqual(new Set(quotes.map(d=>d.source_id)),new Set(['P01','O01']))
  assert.deepEqual(new Set(quotes.map(d=>d.evidence_quote)),new Set(rows.map(r=>r.originals[0].evidence_quote)))
})

test('real Gemini fixture groups the four repeated claims only, even without the encoder',()=>{
  const {groups}=compareRows(original,null,0.55)
  assert.deepEqual(groups,[original.slice(0,4)])
  const merged=mergeGroup(original,original[0].id,groups[0].map(r=>r.id))
  assert.equal(merged.length,4)
  assert.equal(merged[1].originals[0].source_id,'O02')
  assert.match(merged[1].title,/notification/i)
  assert.deepEqual(compareRows(merged,matrix(merged,0.99),0.55).groups,[])
})

test('repeated claims in one source match, unrelated claims in one source stay separate',()=>{
  assert.equal(compareRows(original.slice(1,3),null,.55).groups.length,1)
  assert.equal(compareRows(original.slice(3,5),null,.55).groups.length,0)
})

test('slider changes preview, identical text survives max threshold, rejected drafts never merge',()=>{
  const rows=original.slice(0,2)
  const neighbors=matrix(rows,.66)
  assert.deepEqual(compareRows(rows,neighbors,.80).groups,[rows])
  assert.deepEqual(compareRows(rows,neighbors,.90).groups,[])
  const copied=mock('COPY', rows[0].description.toUpperCase())
  assert.equal(compareRows([rows[0],copied],null,1).groups.length,1)
  copied.status='rejected'
  assert.equal(compareRows([rows[0],copied],null,0).groups.length,0)
  assert.equal(mergeGroup([rows[0],copied],rows[0].id,['COPY']).length,2)
})

test('same title, even at high cosine, cannot bypass differing constraints or opposite actions',()=>{
  for (const [a,b] of [
    ['Show identity verification status.','Verify the identity.'],
    ['View verification status.','View verification status history.'],
    ['Allow blurry photo uploads.','Do not allow blurry photo uploads.'],
    ['Block blurry photos.','Do not block blurry photos.'],
    ['Retry a failed payment from its receipt.','Show the failure reason on the payment receipt.'],
    ['Display card data.','Hide card data.'],
    ['Send a push notification in 5 minutes.','Send a push notification in 5 hours.'],
    ['Retain the user profile for 10 days.','Retain the user profile for 30 days.'],
    ['Keep login codes valid for five minutes.','Keep login codes valid for ten minutes.'],
    ['Require a PIN before payment.','Require a PIN after payment.'],
    ['Notify customers by SMS.','Notify customers by email.'],
    ['Allow recurring payments during a freeze.','Decline recurring payments during a freeze.'],
    ['Keep mobile wallet tokens active.','Suspend active mobile wallet tokens.'],
    ['Agents can see the current status.','Customers can see the current status.'],
  ]) {
    const rows=[mock('A',a),mock('B',b)]
    assert.deepEqual(compareRows(rows,matrix(rows,.99),0).groups,[],a)
  }
})

test('equivalent time limits and spelling variants can describe one requirement',()=>{
  const rows=[mock('A','SMS login codes must expire after five minutes.'),
    mock('B','Texted sign-in PINs must become invalid after 300 seconds.')]
  assert.deepEqual(compareRows(rows,matrix(rows,.54),.55).groups,[rows])
})

test('a bridge does not turn two unrelated endpoints into one group',()=>{
  const rows=['A','B','C'].map(id=>mock(id,'Show verification status in app '+id))
  const neighbors=matrix(rows,(i,j)=>Math.abs(i-j)===2 ? .2 : .9)
  const {groups}=compareRows(rows,neighbors,.7)
  assert.equal(groups.length,1)
  assert.equal(groups[0].length,2)
})

test('keeping a group separate sticks through approval, edits trigger reconsideration',()=>{
  const rows=original.slice(0,2)
  const separate=new Set(separatePairs(rows))
  assert.equal(compareRows(rows.map(approve),null,.55,separate).groups.length,0)
  const edited=revise(rows[0],{title:'Updated title'})
  assert.equal(compareRows([edited,rows[1]],null,.55,separate).groups.length,1)
})

test('deliberately separate requirements have distinct labels in the ranking',()=>{
  const rows=original.slice(1,3).map(r=>approve({...r,title:'View verification status'}))
  const titles=exportPayload(sources,rows,weights,true).decisions.map(d=>d.title)
  assert.equal(new Set(titles).size,2)
  assert.ok(titles.every(t=>t.includes('O01')))
})

test('exact matches still group outside top ten and across extraction batches',()=>{
  const rows=Array.from({length:60},(_,i)=>mock('D'+i,'View verification status'))
  const {groups}=compareRows(rows,{},1)
  assert.equal(groups[0].length,60)
  assert.equal(mergeGroup(rows,rows[0].id,rows.map(r=>r.id))[0].originals.length,60)
})
