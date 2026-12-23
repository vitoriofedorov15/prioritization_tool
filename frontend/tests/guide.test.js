import test from 'node:test'
import assert from 'node:assert/strict'
import { methods, analyze, findFamily } from '../src/pages/methods.js'
import { ahpExample, delphiExample, moscowExample, ratios, topsisExample } from '../src/pages/illustrations.js'
import { readFileSync } from 'node:fs'

test('all nine upload variants have a matching guide, formula and chapter', () => {
  const chapters = {moscow:10, kano:14, topsis:19, fuzzy_topsis:26, intuitionistic_topsis:31,
    fuzzy_delphi:34, intuitionistic_delphi:37, fuzzy_ahp_type1:41, fuzzy_ahp_type2:44}
  const variants = methods.flatMap(m => m.variants)
  assert.equal(methods.length, 6)
  assert.deepEqual(Object.fromEntries(variants.map(v => [v.id,v.page])), chapters)
  for (const v of variants) {
    assert.ok(findFamily(v.id).variants.includes(v))
    assert.ok(v.math && v.formula && v.files)
    assert.equal(analyze(v.id), '/analysis?method='+v.id)
  }
  assert.equal(findFamily('missing'), undefined)
})

test('the fintech preview uses both real sample rankings', () => {
  const data = JSON.parse(readFileSync(new URL('../../examples/fintech-quarter/results.json', import.meta.url)))
  assert.deepEqual(data.slice(0,2).map(s => Object.entries(s.results).sort((a,b) => b[1].score-a[1].score)[0][0]),
    ['Verification status tracker','Document precheck'])
})

test('MoSCoW example reverses priority at two thirds', () => {
  assert.deepEqual(moscowExample(30), [100, 59.3])
  assert.deepEqual(moscowExample(80), [84.6, 100])
})

test('TOPSIS normalizes the axes and recomputes distances', () => {
  assert.deepEqual(topsisExample(7).map(p=>p.score), [50,50,66.7])
  assert.ok(topsisExample(4)[2].score < 50)
  assert.ok(topsisExample(8)[2].score > 66.7)
})

test('two-criterion AHP examples normalize both judgment scales', () => {
  for (const type2 of [false,true]) {
    const weights = ratios.map(r=>ahpExample(r,type2))
    assert.equal(weights[0],.5)
    assert.ok(weights.every((w,i) => w < 1 && (!i || w > weights[i-1])))
  }
  assert.equal(ahpExample(3,true),.75)
})

test('Delphi separates interval width and intuitionistic hesitation', () => {
  assert.equal(delphiExample(2,false).confidence.toFixed(3),'0.367')
  assert.equal(delphiExample(2,true).confidence.toFixed(3),'0.883')
  for (const ifs of [false,true]) assert.ok(delphiExample(0,ifs).confidence > delphiExample(3,ifs).confidence)
})
