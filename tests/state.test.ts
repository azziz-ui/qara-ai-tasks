import {test,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {createReview,initial,language,persist,requestText,reviewLabel,storageKey,updateEntry,validLink} from '../src/state.ts'
import {tasks} from '../src/tasks.ts'

const task=tasks.find(t=>t.id==='triage')!
const link='https://example.org/solution'
const metrics={accuracy:100,validity:100,safety:100,edge:100,passed:task.cases.length,total:task.cases.length}
const report={qualified:true,before:metrics,after:metrics,rows:[]}
const entry={code:task.reference,report,best:100}
const review=createReview(task,entry,link)!

const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
afterEach(()=>{
  if(previous)Object.defineProperty(globalThis,'localStorage',previous)
  else Reflect.deleteProperty(globalThis,'localStorage')
})
function storage(raw:string|null=null){
  const disk={
    getItem(key:string){assert.equal(key,storageKey);return raw},
    setItem(key:string,v:string){assert.equal(key,storageKey);raw=v},
    removeItem(key:string){assert.equal(key,storageKey);raw=null}
  }
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:disk})
  return disk
}

test('direct public code paths only, including when restoring data',()=>{
  for(const url of [link,'https://github.com/team/qara-ai-tasks/blob/main/solution.js'])assert.ok(validLink(url))
  for(const url of [null,{},'', 'http://example.org/x','javascript:alert(1)','https://local/x','https://127.0.0.1/x',
    'https://me:pw@example.org/x','https://@example.org/x','https://example.org\\@host.org/x',
    ...['?key=private','#token','?','#','%3Ftoken%3Dx','%0d%0aBcc','\n','/ghp_test','/123456789012','/me@example.org','x'.repeat(300)].map(x=>link+x)]){
    assert.equal(validLink(url),false,String(url))
  }
})

test('only a passing run on the current draft can create a snapshot',()=>{
  assert.equal(createReview(task,{code:'new',best:100},link),undefined)
  assert.equal(createReview(task,{...entry,report:{...report,qualified:false}},link),undefined)
  assert.equal(createReview(task,entry,link+'?private'),undefined)
  assert.equal(review.status,'queued')
  assert.notEqual(review.metrics,report.after)
  const edited=updateEntry({...entry,review},{code:'new draft'})
  assert.equal(createReview(task,edited,link),undefined)
  assert.equal(edited.review?.code,task.reference)
})

test('draft, complaint, language and manual decisions survive reload without a live report',()=>{
  const disk=storage()
  for(const status of ['queued','revise','invite'] as const){
    const triage={...entry,code:'',complaint:0,saved:true,review:{...review,status}}
    assert.ok(persist({lang:'kk',progress:{triage}}))
    assert.doesNotMatch(disk.getItem(storageKey)!,/report/)
    const restored=initial()
    assert.equal(restored.lang,'kk')
    assert.deepEqual(restored.progress.triage,{code:'',complaint:0,saved:true,best:100,review:{...review,status}})
    assert.equal(createReview(task,restored.progress.triage,link),undefined)
  }
  assert.ok(persist({lang:'ru',progress:{}}))
  assert.equal(disk.getItem(storageKey),null)
  assert.deepEqual(initial().progress,{})
})

test('corruption is isolated per field and per task',()=>{
  const disk=storage('{broken')
  assert.equal(initial().issue,'damaged')
  for(const bad of [{link:link+'?token=x'},{code:{}},{status:'other'},{date:null},{demo:'no'},
    {metrics:{...metrics,accuracy:{}}},{metrics:{...metrics,safety:0}},{metrics:{...metrics,passed:0}}]){
    disk.setItem(storageKey,JSON.stringify({lang:[],progress:{
      triage:{code:'draft',review:{...review,...bad},report,best:{},saved:'yes',complaint:4},
      rag:{code:{},saved:true},guard:[],unknown:{code:'secret'}}}))
    const restored=initial()
    assert.equal(restored.lang,'ru')
    assert.deepEqual(restored.progress,{triage:{code:'draft'},rag:{saved:true}})
  }
})

test('blocked storage and quota failure are reported',()=>{
  const disk=storage()
  disk.getItem=()=>{throw Error('blocked')}
  disk.setItem=()=>{throw Error('full')}
  assert.equal(initial().issue,'unavailable')
  assert.equal(persist({lang:'ru',progress:{triage:entry}}),false)
})

test('export discloses the reference in both languages and excludes code and mock decisions',()=>{
  for(const lang of ['ru','kk'] as const){
    const text=requestText(task,lang,{...review,status:'invite'})
    assert.ok(text.includes(link))
    assert.ok(text.includes(lang==='ru'?'эталон':'үлгі шешім'))
    assert.ok(!text.includes(task.reference))
    assert.ok(!text.includes(reviewLabel('invite',language(lang))))
  }
})
