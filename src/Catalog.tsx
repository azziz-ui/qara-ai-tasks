import {useState} from 'react'
import {ArrowRight, Bookmark, Boxes, ChartNoAxesColumnIncreasing, ChevronDown, Clock3, CircleHelp, Crosshair, Languages, LayoutGrid, List, SlidersHorizontal, X, Info, Braces, Database, Activity} from 'lucide-react'
import {tasks} from './tasks.ts'
import {category,level,type Progress,type T,type Patch} from './state.ts'
import type {Task,Lang} from './model.ts'
import {City} from './City.tsx'

export type Common = {lang:Lang,t:T,progress:Progress,patch:Patch,notify:(text:string)=>void}
export function TaskIcon({task}:{task:Task}) {
  const Icon={triage:Braces,rag:Database,guard:Activity}[task.id]
  return <span className="taskIcon"><Icon aria-hidden/></span>
}
export function TaskMeta({task,t}:{task:Task,t:T}){
  return <div className="meta"><span><ChartNoAxesColumnIncreasing/>{level(task.level,t)}</span>
    <span><Clock3/>{task.hours} {t('ч','сағ')}</span>
    <span title={t('Порог прохождения','Өту межесі')}><Crosshair/>≥ {task.threshold}%</span></div>
}
export function Star({task,progress,patch,t,notify,lang}:Common & {task:Task}){
  const saved=!!progress[task.id]?.saved
  return <button className="icon star" aria-label={saved?t('Убрать из избранного','Таңдаулыдан алу'):t('В избранное','Таңдаулыға қосу')} aria-pressed={saved} aria-description={task.title[lang]}
    onClick={()=>{patch(task.id,{saved:!saved});notify(saved?t('Закладка удалена','Бетбелгі жойылды'):t('Добавлено в избранное','Таңдаулыға қосылды'))}}>
    <Bookmark key={String(saved)} fill={saved?'currentColor':'none'}/></button>
}
export function Catalog(props:Common & {saved:boolean,about:()=>void}){
  const {lang,t,progress,saved,about}=props
  const [filters,update]=useState<Record<string,string>>({})
  const [expanded,expand]=useState(false)
  const [list,view]=useState(false)
  const h=t('ч','сағ')
  const details=[
    {name:'stack',title:t('Стек','Стек'),icon:Boxes,options:tasks.map(x=>[x.id,x.stack])},
    {name:'level',title:t('Сложность','Күрделілік'),icon:ChartNoAxesColumnIncreasing,options:tasks.map(x=>[String(x.level),level(x.level,t)])},
    {name:'hours',title:t('Время','Уақыт'),icon:Clock3,options:tasks.map(x=>[String(x.hours),x.hours+' '+h])},
    {name:'threshold',title:t('Порог','Меже'),icon:Crosshair,options:[85,90,95].map(x=>[String(x),'≥ '+x+'%'])},
    {name:'language',title:t('Язык данных','Дерек тілі'),icon:Languages,options:['RU','KZ','JSON'].map(x=>[x,x])}
  ]
  const shown=tasks.filter(x=>(!saved||progress[x.id]?.saved)&&(!filters.stack||filters.stack===x.id)
    &&(!filters.level||+filters.level===x.level)&&(!filters.hours||+filters.hours===x.hours)
    &&(!filters.threshold||+filters.threshold===x.threshold)&&(!filters.language||x.languages.includes(filters.language)))
  const count=Object.values(filters).filter(Boolean).length
  const desc={
    triage:t('Найдите в сообщениях на русском и казахском номер заказа и адрес. Верните их в формате JSON.','Орысша және қазақша хабарламалардан тапсырыс нөмірі мен мекенжайды тауып, JSON пішімінде қайтарыңыз.'),
    rag:t('Укажите цену или срок доставки со ссылкой на источник. Если данных нет, откажитесь от ответа.','Жеткізу бағасын не мерзімін көрсетіп, дереккөзге сілтеме беріңіз. Дерек болмаса, жауаптан бас тартыңыз.'),
    guard:t('Проверьте время ответа и расход токенов. Блокируйте операции при превышении лимита.','Жауап уақытын және токен шығынын тексеріңіз. Шектен асқан операцияны бұғаттаңыз.')
  }
  return <>
    {!saved&&<section className="hero" data-enter>
      <City/>
      <div className="intro"><h1>{t('AI-задачи Караганды','Қарағандының ЖИ тапсырмалары')}</h1>
        <p>{t('Выберите задачу на 5–20 часов, проверьте код в браузере и подготовьте его к разбору с инженером.','5–20 сағаттық тапсырманы таңдап, кодты браузерде тексеріңіз де, инженермен талдауға дайындаңыз.')}</p>
        <button onClick={about} className="lime"><CircleHelp/>{t('Как это работает','Қалай жұмыс істейді')}</button>
      </div>
    </section>}
    <div className="between catTitle">
      {saved?<h1 aria-live="polite" aria-atomic="true">{t('Избранное','Таңдаулы')} <span className="number">{shown.length}</span></h1>:<h2 aria-live="polite" aria-atomic="true">{t('Каталог задач','Тапсырмалар каталогы')} <span className="number" key={shown.length}>{shown.length}</span></h2>}
      <button className="quiet demo" onClick={about}><Info/>{t('Компании и задачи тестовые','Компаниялар мен тапсырмалар оқу үшін жасалған')}</button>
    </div>
    <div className="toolbar">
      <button className="secondary filterButton" onClick={()=>expand(!expanded)} aria-expanded={expanded} aria-controls="catalog-filters"><SlidersHorizontal/>{t('Фильтры','Сүзгілер')} {count||''}</button>
      <div id="catalog-filters" className={'filters'+(expanded?' expanded':'')}>
        {details.map(({title,icon:Icon,name,options})=><label key={name} className={'filter'+(filters[name]?' chosen':'')}>
          <Icon/>{options.find(([v])=>v===filters[name])?.[1]||title}<ChevronDown/>
          <select data-testid={name} aria-label={title} value={filters[name]||''} onChange={e=>update({...filters,[name]:e.target.value})}>
            <option value="">{title} — {t('все','барлығы')}</option>
            {options.map(([v,label])=><option key={v} value={v}>{label}</option>)}
          </select>
        </label>)}
      </div>
      {count>0&&<button className="quiet" onClick={()=>update({})}><X/>{t('Сбросить','Тазарту')}</button>}
      <div className="switch views">
        <button aria-pressed={!list} aria-label={t('Сетка','Тор')} onClick={()=>view(false)}><LayoutGrid/></button>
        <button aria-pressed={list} aria-label={t('Список','Тізім')} onClick={()=>view(true)}><List/></button>
      </div>
    </div>
    <div className={'taskGrid'+(list?' list':'')}>
      {shown.map(task=>{
        const item=progress[task.id]
        const titleId='task-title-'+task.id
        return <article className="taskCard" key={task.id} aria-labelledby={titleId}>
          <div className="cardTop"><TaskIcon task={task}/><div className="identifier">
            <strong>{task.stack}</strong><span>{category(task,t)}</span>
          </div><Star task={task} {...props}/></div>
          <div className="copy"><h3 id={titleId}>{task.title[lang]}</h3><p>{desc[task.id]}</p></div>
          <TaskMeta task={task} t={t}/>
          <a className="openTask" href={'#'+task.id} aria-describedby={titleId}>{item?.code!==undefined?t('Продолжить','Жалғастыру'):t('Открыть задачу','Тапсырманы ашу')}<ArrowRight/></a>
        </article>
      })}
    </div>
    {!shown.length&&<div className="empty"><h3>{saved&&!count?t('Здесь будут ваши закладки','Бетбелгілеріңіз осы жерде көрінеді'):t('Нет подходящих задач','Сәйкес тапсырма жоқ')}</h3>
      {count?<button className="secondary" onClick={()=>update({})}>{t('Сбросить фильтры','Сүзгілерді тазарту')}</button>:
      <a className="secondary" href="#">{t('Перейти к каталогу','Каталогқа өту')}</a>}</div>}
  </>
}
