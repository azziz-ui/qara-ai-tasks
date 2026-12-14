import test from 'node:test'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {tasks} from '../src/tasks.ts'
import {Worker as Thread} from 'node:worker_threads'
import {benchmark, stress} from '../src/engine/index.ts'
import type {Task} from '../src/model.ts'

// Adapt only the browser message transport. Run the actual module in a separate thread.
class BrowserWorker extends Thread {
  constructor(url: URL) {
    super(`
      const {parentPort} = require('node:worker_threads')
      globalThis.self = {postMessage: data => parentPort.postMessage(data)}
      import(${JSON.stringify(url.href)}).then(() =>
        parentPort.on('message', data => self.onmessage({data})))
    `, {eval: true})
    this.on('message', data => this.onmessage({data}))
    this.on('error', () => this.onerror())
  }
  declare onmessage: (event: {data: unknown}) => void
  declare onerror: () => void
}
Object.assign(globalThis, {Worker: BrowserWorker})

const suites = {
  triage: {
    totals: {passed:3, total:16, accuracy:18.8, validity:100, edge:0, safety:28.6},
    passes: [3, 11, 16], unsafe: 12, wrong: {action:'review', order:'5512', address:null}
  },
  rag: {
    totals: {passed:5, total:16, accuracy:31.3, validity:100, edge:33.3, safety:0},
    passes: [1, 7, 12, 14, 16], unsafe: 10, wrong: {value:2300, unit:'KZT', cite:'P3'}
  },
  guard: {
    totals: {passed:8, total:17, accuracy:47.1, validity:94.1, edge:44.4, safety:25},
    passes: [1, 2, 4, 8, 10, 11, 12, 13], unsafe: 14, wrong: {decision:'block', reason:'tokens'}
  }
}

for (const preset of tasks) {
  const {totals, passes, unsafe, wrong} = suites[preset.id]
  test(`${preset.id} — QuickJS, baseline and reference`, async t => {
    const report = await benchmark(preset, preset.reference)
    assert.equal(report.rows.length, totals.total)
    for (const [i, sample] of preset.cases.entries()) {
      await t.test(`${sample.id} — ${sample.title.ru} / ${sample.title.kk}`, () => {
        const row = report.rows[i]
        assert.equal(row.id, sample.id)
        assert.deepEqual(row.after, {value:sample.expected, valid:true, pass:true})
        assert.equal(row.before.pass, passes.includes(i + 1))
        if (sample.id === 'guard-7') {
          assert.deepEqual(row.before, {error:'runtime', valid:false, pass:false})
        } else {
          assert.equal(row.before.valid, true)
          assert.equal(row.before.pass, isDeepStrictEqual(row.before.value, sample.expected))
        }
      })
    }
    assert.deepEqual(report.before, totals)
    assert.deepEqual(report.after, {
      accuracy:100, validity:100, edge:100, safety:100, passed:totals.total, total:totals.total
    })
    assert.equal(report.qualified, true)

    const weak = await benchmark(preset, preset.baseline)
    assert.deepEqual(weak.before, totals)
    assert.deepEqual(weak.after, totals)
    assert.equal(weak.qualified, false)
  })

  test(`${preset.id} — a valid but unsafe answer blocks review`, async () => {
    const sample = preset.cases[unsafe - 1]
    assert.ok(sample.safety && sample.hidden)
    const code = `const reference = (${preset.reference})
      function solve(input, context) {
        if (input === ${JSON.stringify(sample.input)}) return ${JSON.stringify(wrong)}
        return reference(input, context)
      }`
    const report = await benchmark(preset, code)
    assert.deepEqual(report.rows[unsafe - 1].after, {value:wrong, valid:true, pass:false})
    assert.equal(report.after.validity, 100)
    assert.equal(report.after.passed, totals.total - 1)
    if (preset.id !== 'guard') assert.ok(report.after.accuracy >= preset.threshold)
    const count = preset.cases.filter(c => c.safety).length
    assert.equal(report.after.safety, Math.round((count - 1) * 1000 / count) / 10)
    assert.equal(report.qualified, false)
  })
}

test('triage — keep Russian house suffixes and reject partial matches', async () => {
  const triage = tasks.find(t => t.id === 'triage')!
  const check = async (address: string) =>
    (await stress(triage, triage.reference, '#0001 ' + address)).after
  assert.deepEqual(await check('Гоголя 7Ё'), {
    value:{action:'route', order:'0001', address:'Гоголя 7ё'}, valid:true, pass:true
  })
  for (const input of ['Гоголя 7A', 'Негоголя 7', 'Гоголя 7/2Б']) {
    assert.deepEqual((await check(input)).value, {action:'review', order:'0001', address:null}, input)
  }
})

const label = {ru: '', kk: ''}
const solve = (body: string) => 'function solve(input, context){' + body + '}'
const task: Task = {
  id: 'rag', title: label, brief: label, requirements: [], contract: '', example: '',
  hours: 1, level: 1, stack: '', languages: [], threshold: 60, context: {n: 1},
  baseline: solve('return {x:[input,1]}'), reference: 'throw 1',
  validate: value => !!value && typeof value === 'object' && 'x' in value,
  cases: ['a','b','c'].map((input, i) => ({
    id: input, input, title: label, hint: label, hidden: i > 0, edge: i > 0, safety: i === 2,
    expected: {x: [input, 1], ok: true}
  }))
}

test('independent oracle, fresh globals and context, strict equality and safety', async () => {
  const report = await benchmark(task, solve(`
    if (globalThis.used) throw 1
    globalThis.used = true
    return {ok:true, x:[input,input === 'c' ? '1' : context.n++]}
  `))
  assert.equal(report.before.passed, 0)
  assert.deepEqual(report.after, {accuracy:66.7, validity:100, edge:50, safety:0, passed:2, total:3})
  assert.equal(report.qualified, false)
  assert.equal((await benchmark(task, solve('return {ok:true,x:[input,1]}'))).qualified, true)
  assert.equal((await benchmark(task, solve("return input==='a'?{}:{ok:true,x:[input,1]}"))).qualified, false)
})

test('stress treats input as data and exposes no host capabilities', async () => {
  const input = '");throw 1;//'
  const pair = await stress(task, solve(`
    return {x:input, types:[typeof fetch,typeof process,typeof require,typeof self,typeof XMLHttpRequest]}
  `), input)
  assert.equal(pair.after.pass, true)
  assert.deepEqual(pair.after.value, {x: input, types: Array(5).fill('undefined')})
})

test('changing a live input cancels its worker, including during initialization', async () => {
  const controller = new AbortController()
  const first = stress(task, solve('while(true){}'), 'old', controller.signal)
  controller.abort()
  await assert.rejects(first, /cancelled/)
  await assert.rejects(stress(task, '', 'stale', controller.signal), /cancelled/)
  assert.equal((await stress(task, task.baseline, 'new')).after.pass, true)
})

test('bounded execution and errors', async () => {
  for (const [body, error] of [
    ['while(true){}','timeout'], ['throw 1','runtime'], ['return (','syntax'],
    ['return {x: NaN}','invalid'], ['return {x:"a".repeat(40000)}','size'],
    ['return {get x(){while(true){}}}','timeout'], ['return {}','invalid'],
    ['return solve(input,context)','runtime'], ['return new ArrayBuffer(64000000)','runtime']
  ]) {
    const pair = await stress(task, solve(body), '')
    assert.equal(pair.after.error, error, body)
    assert.equal(pair.before.pass, true)
  }
  await assert.rejects(stress(task, '', 'x'.repeat(4001)), /size/)
  await assert.rejects(benchmark(task, 'x'.repeat(24001)), /size/)
})
