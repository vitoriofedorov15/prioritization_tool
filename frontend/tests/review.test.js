import test from 'node:test'
import assert from 'node:assert/strict'
import { draftRow, mergeRows, revise, exportPayload } from '../src/pages/review.js'

import { barStyle, scoreScale, ranking, formatScore } from '../src/pages/scores.js'

const weights = { Product: '0.45', Operations: '0.35', Risk: '0.2' }
const ratings = { Product: 'M', Operations: 'S', Risk: 'C' }
const approved = id => ({ ...draftRow({ title: 'Status', description: 'Track status',
  evidence_quote: 'Evidence ' + id, requirement_id: id }), status: 'approved', ratings })

test('merge retains all evidence and revokes approval and ratings', () => {
  const merged = mergeRows([approved('a'), approved('b')], 'a', 'b')
  assert.equal(merged.length, 1)
  assert.deepEqual(merged[0].originals.map(d => d.evidence_quote), ['Evidence a', 'Evidence b'])
  assert.deepEqual(merged[0].originals.map(draftRow).map(d => d.id), ['a', 'b'])
  assert.equal(merged[0].status, 'pending')
  assert.deepEqual(merged[0].ratings, {})
})

test('incomplete or edited decisions cannot be ranked', () => {
  const row = approved('a')
  assert.equal(exportPayload([], [row], weights, false), null)
  assert.equal(exportPayload([], [row], { ...weights, Risk: '' }, true), null)
  assert.equal(exportPayload([], [revise(row, { description: 'Changed' })], weights, true), null)
  assert.equal(exportPayload([], [{ ...row, ratings: {} }], weights, true), null)
})

test('only approved items enter the CSV payload', () => {
  const rows = [approved('a'), { ...approved('b'), status: 'rejected' }]
  const payload = exportPayload([], rows, weights, true)
  assert.equal(payload.decisions.length, 1)
  assert.equal(payload.decisions[0].originals[0].requirement_id, 'a')
})

test('comparison ranks preserve ties and small-scale scores', () => {
  const rows = ranking({ a: {score: 0.02}, b: {score: 0.7654}, c: {score: 0.7654} })
  assert.deepEqual(rows.map(row => row.rank), [1, 1, 3])
  assert.equal(formatScore('fuzzy_topsis', rows[0].score), '0.7654')
})

test('length and saturation rise together, independent of method units', () => {
  const colors = [0, 0.25, 0.5, 0.8, 0.95, 1].map(f => {
    const style = barStyle(f, 1)
    assert.equal(style.width, f * 100 + '%')
    assert.deepEqual(style, barStyle(f * 100))
    return style.backgroundColor.match(/hsl\(224 (\d+)% (\d+)%\)/).slice(1).map(Number)
  })
  for (let i = 1; i < colors.length; i++) {
    assert.ok(colors[i][0] > colors[i-1][0])
    assert.ok(colors[i][1] < colors[i-1][1])
  }
  assert.equal(barStyle(-0.2, 1).width, '0%')
  assert.equal(barStyle(140).width, '100%')
  assert.equal(barStyle(0, 0).width, '0%')
})

test('chart scales respect fractional, relative and 100-point scores', () => {
  const rows = ranking({ a: { score: 2.5 }, b: { score: 1.25 } })
  assert.equal(scoreScale('moscow', rows), 100)
  assert.equal(scoreScale('fuzzy_topsis', rows), 1)
  assert.equal(scoreScale('intuitionistic_topsis', rows), 1)
  assert.equal(barStyle(1.25, scoreScale('fuzzy_ahp_type1', rows)).width, '50%')
})
