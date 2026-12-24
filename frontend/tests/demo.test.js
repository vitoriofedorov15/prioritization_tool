import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { adjust, readOptions, scoreOptions } from '../src/demo/weights.js'
import { compareRows } from '../src/pages/duplicates.js'
import { draftRow, mergeGroup } from '../src/pages/review.js'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const options = readOptions(read('../../examples/fintech-quarter/options.csv'))
const runs = JSON.parse(read('../../examples/fintech-quarter/results.json'))

test('demo matches all twelve Python scores for both MoSCoW scenarios', () => {
  assert.equal(options.length, 12)
  for (const [i, weights] of [[45,35,20], [20,20,60]].entries()) {
    const results = scoreOptions(options, weights)
    for (const { name } of options) assert.equal(results[name].score, runs[i].results[name].score, name)
  }
})

test('moving any slider preserves the total and keeps every stakeholder represented', () => {
  let weights = [45,35,20]
  for (let value = 1; value <= 98; value++) {
    for (let i = 0; i < 3; i++) {
      weights = adjust(weights, i, value)
      assert.equal(weights[i], value)
      assert.equal(weights.reduce((a,b) => a+b), 100)
      assert.ok(weights.every(w => w > 0))
    }
  }
})

test('demo groups the four status drafts and keeps the remaining three distinct', () => {
  const fixture = JSON.parse(read('../../examples/ai-intake/verification-duplicate-check.json'))
  const scores = JSON.parse(read('../src/demo/neighbors.json'))
  const rows = fixture.batches.flatMap(b => b.requirements.map(draftRow))
  assert.deepEqual(Object.keys(scores), rows.map(row => row.id))
  const { groups } = compareRows(rows, scores, 0.55)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].length, 4)
  assert.deepEqual(groups[0].map(row => row.originals[0].source_id), ['P01','O01','O01','O02'])
  const merged = mergeGroup(rows, groups[0][0].id, groups[0].map(row => row.id))
  assert.equal(merged.length, 4)
  assert.equal(merged.flatMap(row => row.originals).length, 7)
  assert.equal(compareRows(merged, scores, 0).groups.length, 0)
})
