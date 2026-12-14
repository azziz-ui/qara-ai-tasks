import type { Lang, Metrics, Report, Task } from './model.ts'
import { tasks } from './tasks.ts'

export type Review = {
  link: string
  status: 'queued' | 'invite' | 'revise'
  date: number
  code: string
  demo: boolean
  metrics: Metrics
}
export type Entry = {
  saved?: boolean
  code?: string
  report?: Report
  best?: number
  usedExample?: boolean
  review?: Review
  complaint?: number
}
export type Progress = Partial<Record<Task['id'], Entry>>
export type Patch = (id:Task['id'], partial:Partial<Entry>)=>void
export type T = (ru:string,kk:string)=>string
export const language = (lang:Lang):T => (ru,kk)=>lang==='ru'?ru:kk
export const storageKey = 'qara.tasks.1'
export type State = {lang:Lang,progress:Progress,issue?:'unavailable'|'damaged'}
const record=(v:unknown):v is Record<string,unknown> =>
  !!v && typeof v==='object' && !Array.isArray(v)
const percent=(v:unknown):v is number => typeof v==='number' && v>=0 && v<=100
const source=(v:unknown):v is string => typeof v==='string' && v.length<=24000

export function validLink(raw:unknown):raw is string {
  // Check the original text too. URL normalizes backslashes, tabs and empty credentials.
  if(typeof raw!=='string' || raw.length>300 || !/^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9._~/-]*)?$/i.test(raw))return false
  if(/\d{10,}|gh[pousr]_|github_pat_|glpat-|\/sk-|\/(?:token|secret|password|api[-_]?key)(?:\/|$)/i.test(raw))return false
  try {
    const {hostname,pathname}=new URL(raw)
    const labels=hostname.split('.')
    return labels.length>1 && labels.every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
      /^[a-z]{2,}$/.test(labels.at(-1)!) && !/\.(?:localhost|local|internal)$/.test(hostname) &&
      pathname!=='/' && !/\/\.{1,2}(?:\/|$)/.test(raw)
  } catch {return false}
}

function readReview(task:Task,value:unknown):Review|undefined {
  if(!record(value) || !record(value.metrics))return
  const {link,status,date,code,demo}=value
  const {accuracy,validity,edge,safety,passed,total}=value.metrics
  if(!validLink(link) || !source(code) || !code.trim() || typeof demo!=='boolean' ||
     (status!=='queued' && status!=='invite' && status!=='revise') ||
     typeof date!=='number' || !Number.isSafeInteger(date) || date<=0 || date>8.64e15 ||
     total!==task.cases.length || typeof passed!=='number' || !Number.isInteger(passed) ||
     passed>total || passed*100<task.threshold*total || !percent(accuracy) || accuracy!==Math.round(passed*1000/total)/10 ||
     validity!==100 || safety!==100 || !percent(edge))return
  return {link,status,date,code,demo:demo||code.trim()===task.reference.trim(),
    metrics:{accuracy,validity,edge,safety,passed,total}}
}

export function initial():State {
  const state:State={lang:'ru',progress:{}}
  let raw
  try {raw=localStorage.getItem(storageKey)}
  catch {return {...state,issue:'unavailable'}}
  return decodeState(raw)
}

export function decodeState(raw:string|null):State {
  const state:State={lang:'ru',progress:{}}
  if(raw===null)return state
  let data:unknown
  try {data=JSON.parse(raw)}
  catch {return {...state,issue:'damaged'}}
  if(!record(data))return {...state,issue:'damaged'}
  if(data.lang==='kk')state.lang='kk'
  if(!record(data.progress))return {...state,issue:'damaged'}
  for(const task of tasks){
    const item=data.progress[task.id]
    if(item===undefined)continue
    if(!record(item)){state.issue='damaged';continue}
    const entry:Entry={}
    if(source(item.code))entry.code=item.code
    if(typeof item.saved==='boolean')entry.saved=item.saved
    if(typeof item.usedExample==='boolean')entry.usedExample=item.usedExample
    if(percent(item.best))entry.best=item.best
    if(typeof item.complaint==='number' && Number.isInteger(item.complaint) && item.complaint>=0 && item.complaint<4)
      entry.complaint=item.complaint
    const review=readReview(task,item.review)
    if(review)entry.review=review
    if(Object.keys(item).some(key=>!Object.hasOwn(entry,key)))state.issue='damaged'
    if(Object.keys(entry).length)state.progress[task.id]=entry
  }
  return state
}

export function encodeState({lang,progress}:State) {
  return JSON.stringify({lang,progress},(key,v)=>key==='report'?undefined:v)
}

export function persist({lang,progress}:State){
  try {
    if(!Object.keys(progress).length)localStorage.removeItem(storageKey)
    if(lang!=='ru'||Object.keys(progress).length)
      localStorage.setItem(storageKey,encodeState({lang,progress}))
    return true
  } catch {return false}
}

export function updateEntry(previous:Entry|undefined,patch:Partial<Entry>):Entry {
  const next={...previous,...patch}
  if(next.code!==previous?.code && !patch.report)delete next.report
  return next
}

export function createReview(task:Task,entry:Entry|undefined,link:string){
  if(!entry?.report?.qualified)return
  return readReview(task,{link,status:'queued',date:Date.now(),metrics:entry.report.after,
    code:entry.code,demo:!!entry.usedExample})
}

export function requestText(task:Task,lang:Lang,r:Review){
  const t=language(lang)
  return [
    t('Здравствуйте! Можно обсудить моё решение на групповом техническом разборе в Караганде?','Сәлеметсіз бе! Шешімімді Қарағандыдағы топтық техникалық талдауда талқылауға бола ма?'),
    task.title[lang]+' / Qara AI',
    t('Учебная задача, синтетические данные. Проверка выполнена в браузере.','Оқу тапсырмасы, жасанды деректер. Тексеру браузерде орындалды.'),
    r.demo?t('При работе использован демонстрационный эталон.','Жұмыста үлгі шешім қолданылды.'):'',
    r.metrics.passed+'/'+r.metrics.total+' ('+r.metrics.accuracy+'%)',
    r.link,
    t('Какой граничный случай стоит добавить и почему?','Қандай шеткі жағдайды қосқан дұрыс және неліктен?')
  ].filter(Boolean).join('\n')
}
export function category(task:Task,t:T){
  return {triage:t('Логистика','Логистика'),rag:t('B2B-поддержка','B2B қолдауы'),guard:t('Финтех','Финтех')}[task.id]
}
export function level(n:number,t:T){
  return [t('Средняя','Орташа'),t('Высокая','Жоғары'),t('Экспертная','Сарапшы')][n-1]
}
export function reviewLabel(status:Review['status'],t:T){
  return {queued:t('На рассмотрении','Қаралып жатыр'),invite:t('Приглашение на разбор','Талдауға шақыру'),revise:t('На доработке','Түзету қажет')}[status]
}

