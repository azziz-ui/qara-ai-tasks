import {useState,useRef,useEffect} from 'react'
import {ArrowLeft, Braces, Check, ClipboardCopy, Code2, FileText, Flag, FlaskConical, LockKeyhole, Play, RotateCcw, Send, Terminal, X} from 'lucide-react'
import {benchmark,stress} from './engine/index.ts'
import type {Task,Pair} from './model.ts'
import {category} from './state.ts'
import {TaskMeta,Star,type Common} from './Catalog.tsx'
import {ReviewForm} from './Review.tsx'
import {Cases,Diff,Score,problem} from './Results.tsx'

function runError(error:unknown){
  if(error instanceof Error && ['timeout','size','load'].includes(error.message))return error.message
  return 'worker'
}

export function Workspace(props:Common & {task:Task,complaint:()=>void}){
  const {lang,t,task,patch,progress,complaint,notify}=props
  const entry=progress[task.id]
  const code=entry?.code??task.baseline
  const report=entry?.report
  const [tab,select]=useState<'brief'|'tests'|'live'|'request'>('brief')
  const [sample,change]=useState({input:task.example})
  const {input}=sample
  const [pair,compare]=useState<Pair>()
  const [busy,run]=useState(false)
  const [testError,failTests]=useState('')
  const [liveError,failLive]=useState('')
  const [restore,undo]=useState<{code:string,demo:boolean}>()
  const [showCode,codeView]=useState(false)
  const [copied,copy]=useState(false)
  const output=useRef<HTMLDivElement>(null)
  const num=useRef<HTMLDivElement>(null)
  const area=useRef<HTMLTextAreaElement>(null)
  const request=useRef(0)
  useEffect(()=>()=>{request.current++},[])
  function setCode(text:string,demo:boolean){
    request.current++
    patch(task.id,{code:text,report:undefined,usedExample:demo})
    compare(undefined);failTests('');failLive('')
  }
  function preset(text:string,demo:boolean){
    if(text===code)return
    if(code!==task.baseline&&code!==task.reference)undo({code,demo:!!entry?.usedExample})
    setCode(text,demo)
    if(area.current){area.current.scrollTop=0;area.current.scrollLeft=0}
    notify(demo?t('Загружен эталон для демо','Үлгі шешім жүктелді'):t('Загружен базовый шаблон','Бастапқы үлгі жүктелді'))
  }
  function showOutput(){
    if(innerWidth<901)requestAnimationFrame(()=>output.current?.scrollIntoView({block:'start'}))
  }
  async function execute(){
    const id=++request.current
    failTests('');run(true);select('tests');showOutput()
    if(report)patch(task.id,{report:undefined})
    try{
      const result=await benchmark(task,code)
      if(id===request.current)patch(task.id,{code,report:result,best:Math.max(entry?.best??0,result.after.accuracy)})
    }catch(e){if(id===request.current)failTests(runError(e))}
    finally{if(id===request.current)run(false)}
  }
  useEffect(()=>{
    if(tab!=='live'||!sample.input.trim()||busy)return
    const id=++request.current
    const controller=new AbortController()
    const timer=setTimeout(async()=>{
      if(id!==request.current)return
      try{
        const data=await stress(task,code,sample.input,controller.signal)
        if(id===request.current)compare(data)
      }catch(e){if(id===request.current)failLive(runError(e))}
    },350)
    return ()=>{
      clearTimeout(timer)
      controller.abort()
      // A new benchmark may already own the counter when this tab unmounts.
      if(request.current===id)request.current++
    }
  },[tab,sample,code,task,busy])
  function liveText(text:string){
    request.current++
    change({input:text});compare(undefined);failLive('')
  }
  function openTab(id:typeof tab){
    if(id===tab)return
    if(tab==='live')request.current++
    if(id==='live'){compare(undefined);failLive('')}
    select(id)
  }
  const tabs=[
    ['brief',FileText,t('Условие','Шарт')],
    ['tests',Terminal,t('Тесты','Тесттер')],
    ['live',FlaskConical,t('Стресс-тест','Стресс-тест')],
    ['request',report?.qualified||entry?.review?Send:LockKeyhole,t('Ревью','Талдау')]
  ] as const
  const info=<div className="infoPanel">
    <p className="small">{category(task,t)} / {t('Демо-компания Караганды','Қарағандының демо компаниясы')}</p>
    <p>{task.brief[lang]}</p>
    <p className="hint">{t('Базовый шаблон решает только часть задачи. Запустите тесты, откройте первую ошибку и исправьте solve.','Бастапқы үлгі тапсырманың бір бөлігін ғана орындайды. Тесттерді іске қосып, алғашқы қатені ашыңыз да, solve функциясын түзетіңіз.')}</p>
    <h3>{t('Контракт функции','Функция шарты')}</h3>
    <p><code>solve(input, context)</code> — {t('синхронная функция. На входе строка и справочник, на выходе объект.','синхронды функция. Кірісі жол мен анықтамалық, шығысы объект.')}</p>
    <pre>{task.contract}</pre>
    <details><summary><Braces/>{t('Данные context','context деректері')}</summary><pre>{JSON.stringify(task.context,null,2)}</pre></details>
    <h3>{t('Правила обработки','Өңдеу ережелері')}</h3>
    <ol>{task.requirements.map((rule,i)=><li key={i}>{rule[lang]}</li>)}</ol>
    <p>{t('Для зачёта нужны','Өту үшін')} ≥ {task.threshold}% {t('точности, 100% по схеме и безопасности, ни одного сбоя.','дәлдік, схема мен қауіпсіздік бойынша 100% және қатесіз орындалу қажет.')}</p>
    <button className="quiet" onClick={complaint}><Flag/>{t('Пожаловаться на задачу','Тапсырмаға шағымдану')}</button>
  </div>
  return <section className="workspace">
    <a href="#catalog" className="back"><ArrowLeft/>{t('Все задачи','Барлық тапсырмалар')}</a>
    <div className="between workHead"><div><h1>{task.title[lang]}</h1><TaskMeta task={task} t={t}/></div><Star {...props}/></div>
    <div className="workGrid">
      <div ref={output} className="panel output">
        <div className="tabs" role="group" aria-label={t('Разделы задачи','Тапсырма бөлімдері')}>{tabs.map(([id,Icon,label])=><button key={id} data-testid={id} aria-pressed={id===tab}
          disabled={busy} onClick={()=>openTab(id)}><Icon/>{label}</button>)}</div>
        <div className="tabContent" key={tab}>
          {tab==='tests'&&testError&&<p className="warning" role="alert">{problem(testError,t)}</p>}
          {tab==='brief'&&info}
          {tab==='tests'&&(busy?<div role="status" className="loading">{t('Выполняем код в песочнице…','Код оқшау ортада орындалуда…')}</div>:
            report?<Score report={report} baseline={code===task.baseline} task={task} lang={lang} t={t} next={()=>{openTab('request');showOutput()}}/>:
            <Cases task={task} lang={lang} t={t}/>)}
          {tab==='live'&&<div className="live">
            <h2>{t('Стресс-тест жюри','Қазылардың стресс-тесті')}</h2>
            <p>{t('Введите свой пример без личных данных. Сравним базовый код и ваш вариант. На произвольном вводе оцениваем только схему.','Жеке деректерсіз мысал енгізіңіз. Бастапқы код пен сіздің нұсқаңызды салыстырамыз. Еркін кіріс үшін тек схема тексеріледі.')}</p>
            <label>{task.id==='guard'?t('JSON операции','Операция JSON-ы'):t('Текст запроса','Сұрау мәтіні')}
            <textarea data-testid="jury" maxLength={4000} rows={4} value={input} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={e=>liveText(e.target.value)}/></label>
            <div className="between">
              <button className="quiet" onClick={()=>liveText(task.example)}><RotateCcw/>{t('Вернуть пример','Мысалды қайтару')}</button>
              <button className="quiet" onClick={()=>liveText('')}><X/>{t('Очистить','Тазарту')}</button>
            </div>
            {liveError?<div className="warning" role="alert">{problem(liveError,t)}
              <button className="quiet" onClick={()=>liveText(input)}><RotateCcw/>{t('Повторить проверку','Қайта тексеру')}</button>
            </div>:<div aria-live="polite">{pair?<Diff pair={pair} t={t}/>:input.trim()?<p className="loading">{t('Проверка…','Тексерілуде…')}</p>:
              <p className="small">{t('Введите текст или верните пример, чтобы запустить проверку.','Тексеру үшін мәтін енгізіңіз немесе мысалды қайтарыңыз.')}</p>}</div>}
          </div>}
          {tab==='request'&&<ReviewForm {...props}/>}
        </div>
      </div>
      <div className={'panel editor'+(showCode?' showCode':'')}>
        <div className="between editorTitle">
          <strong><Code2/>solution.js</strong>
          <button className="quiet" onClick={async()=>{try{await navigator.clipboard.writeText(code);copy(true);setTimeout(()=>copy(false),1600)}catch{area.current?.select()}}}>
            {copied?<Check/>:<ClipboardCopy/>}{copied?t('Скопировано','Көшірілді'):t('Копировать','Көшіру')}</button>
        </div>
        <div className="presets">
          <button data-testid="baseline" disabled={busy} aria-pressed={code===task.baseline} onClick={()=>preset(task.baseline,false)}>{t('Базовый шаблон','Бастапқы үлгі')}</button>
          <button data-testid="reference" disabled={busy} aria-pressed={code===task.reference} onClick={()=>preset(task.reference,true)}>{t('Эталон для демо','Үлгі шешім')}</button>
          {restore&&<button disabled={busy} onClick={()=>{setCode(restore.code,restore.demo);undo(undefined)}}><RotateCcw/>{t('Вернуть код','Кодты қайтару')}</button>}
        </div>
        <button className="quiet mobileCode" aria-expanded={showCode} onClick={()=>codeView(!showCode)}>{showCode?t('Свернуть редактор','Редакторды жию'):t('Развернуть редактор','Редакторды кеңейту')}</button>
        <div className="codebox">
          <div ref={num} className="lines" aria-hidden>{code.split('\n').map((_,i)=>i+1).join('\n')}</div>
          <textarea aria-label={t('Редактор решения','Шешім редакторы')} data-testid="editor" ref={area} value={code} disabled={busy}
            spellCheck="false" autoComplete="off" autoCorrect="off" autoCapitalize="off" wrap="off" maxLength={24000}
            onChange={e=>setCode(e.target.value,!!entry?.usedExample||e.target.value===task.reference)}
            onScroll={e=>{if(num.current)num.current.scrollTop=e.currentTarget.scrollTop}}/>
        </div>
        <div className="runBar">
          <span className="small">QuickJS / {task.cases.length} {t('тестов','тест')}</span>
          <button data-testid="run" className="lime" onClick={execute} disabled={busy||!code.trim()}><Play fill="currentColor"/>{busy?t('Выполняется…','Орындалуда…'):t('Запустить тесты','Тесттерді іске қосу')}</button>
        </div>
      </div>
    </div>
    <p className="small safeNote">{t('Учебная проба без трудового договора. Не вставляйте личные данные или секреты. Ввод для стресс-теста не сохраняется.','Еңбек шартынсыз оқу тәжірибесі. Жеке деректер мен құпияларды енгізбеңіз. Стресс-тест мәтіні сақталмайды.')}</p>
  </section>
}
