import test from 'node:test'
import assert from 'node:assert/strict'
import { tasks } from '../src/tasks.ts'

for (const task of tasks) {
  test(`${task.id} — fixtures and output schema`, () => {
    assert.equal(new Set(task.cases.map(c => c.input)).size, task.cases.length)
    assert.ok(task.cases.some(c => !c.hidden && c.input === task.example))
    for (const [i, sample] of task.cases.entries()) {
      assert.equal(sample.id, `${task.id}-${i+1}`)
      for (const lang of ['ru', 'kk'] as const) {
        assert.ok(sample.title[lang].trim(), sample.id)
        assert.ok(sample.hint[lang].trim(), sample.id)
      }
      assert.ok(task.validate(sample.expected), sample.id)
      assert.ok(!task.validate({...sample.expected as object, extra:true}), sample.id)
    }
    for (const bad of [null,[],{},false,{action:'route',order:null,address:null},
      {value:null,unit:'h',cite:null},{decision:'allow',reason:'tokens'}])
      assert.equal(task.validate(bad),false)
  })
}
