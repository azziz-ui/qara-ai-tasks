import {createRoot} from 'react-dom/client'
import {useState, useEffect, useRef, type ReactNode} from 'react'
import {Bookmark,ChartNoAxesColumn,Layers,UserRound, X, Flag, ShieldCheck, Check, ArrowUpRight, Trash2} from 'lucide-react'
import {tasks} from './tasks.ts'
import {initial,language,persist,updateEntry,encodeState, type Patch, type T,type State} from './state.ts'
import {Account,saveProfile,serverMode,type Profile} from './Account.tsx'
import {Landscape} from './Landscape.tsx'
import {Catalog} from './Catalog.tsx'
import {Workspace} from './Workspace.tsx'
import {ProgressView} from './Review.tsx'
import './style.css'
import './practice.css'
import './catalog.css'
import './night.css'

function Modal({title,close,children,t}:{title:string,close:()=>void,children:ReactNode,t:T}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current!; el.showModal();return ()=>el.close()},[])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="modalContent">
      <div className="between"><h2 id="dialog-title">{title}</h2>
        <button className="icon" aria-label={t('Закрыть','Жабу')} onClick={close}><X/></button></div>
      {children}
    </div>
  </dialog>
}
function App(){
  const [route,go]=useState(location.hash.slice(1))
  const [state,set]=useState(initial)
  const {lang,progress}=state
  const loaded=useRef(state)
  const [modal,show]=useState<''|'about'|'report'|'clear'|'source'|'account'>('')
  const [profile,identify]=useState<Profile|null>(null)
  const writes=useRef(Promise.resolve(true))
  const pending=useRef<string|null>(null)
  function flush(){
    const data=pending.current
    if(data!==null&&profile){
      pending.current=null
      writes.current=writes.current.then(async()=>{
        try{await saveProfile(profile,data);setError(undefined);return true}
        catch{setError('unavailable');return false}
      })
    }
    return writes.current
  }
  function change(user:Profile|null,next:State){
    loaded.current=next
    identify(user);set(next);setError(next.issue);show('')
    writes.current=Promise.resolve(true)
    notify(user?t('Вы вошли в профиль','Профильге кірдіңіз'):t('Гостевой режим','Қонақ режимі'))
  }
  const [diskError,setError]=useState(state.issue)
  const [notice,notify]=useState('')
  const t=language(lang)
  const task=tasks.find(item=>item.id===route)
  const patch:Patch=(id,update)=>set(old=>({...old,progress:{...old.progress,[id]:updateEntry(old.progress[id],update)}}))
  useEffect(()=>{
    function move(){ go(location.hash.slice(1));show('');window.scrollTo({top:0,behavior:"instant"}) }
    window.addEventListener('hashchange',move)
    return ()=>window.removeEventListener('hashchange',move)
  },[])
  useEffect(()=>{if(notice){const id=setTimeout(()=>notify(''),2800);return ()=>clearTimeout(id)}},[notice])
  useEffect(()=>{
    document.documentElement.lang=lang
    document.title=(task?.title[lang]??t('AI-задачи Караганды','Қарағандының ЖИ тапсырмалары'))+' — Qara AI'
  },[lang,task])
  useEffect(()=>{
    // Do not overwrite unreadable data just by opening the page.
    if(state===loaded.current)return
    loaded.current=state
    if(!profile){setError(persist(state)?undefined:'unavailable');return}
    pending.current=encodeState(state)
    if(!serverMode){void flush();return}
    const timer=setTimeout(flush,250)
    const hide=()=>{if(document.hidden)void flush()}
    document.addEventListener('visibilitychange',hide)
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)}
  },[state,profile])
  useEffect(()=>{
    if(route==='catalog') document.getElementById('catalog')?.scrollIntoView({behavior:'instant'})
  },[route])
  const links=[
    {id:'catalog',icon:Layers,text:t('Каталог','Каталог')},
    {id:'saved',icon:Bookmark,text:t('Избранное','Таңдаулы')},
    {id:'progress',icon:ChartNoAxesColumn,text:t('Мой прогресс','Нәтижелерім')}
  ]
  const draft=tasks.find(a=>progress[a.id]?.code!==undefined&&!progress[a.id]?.review)
  const entryTask=draft??tasks.find(a=>!progress[a.id]?.review)??tasks[0]
  const reasons=[t('Требуют личные данные','Жеке деректер сұрайды'),t('Предлагают личную встречу','Оңаша кездесуді ұсынады'),t('Предлагают неоплачиваемую работу','Ақысыз жұмыс ұсынады'),t('Ошибка в условии или тесте','Шартта немесе тестте қате бар')]
  const [reason,setReason]=useState(0)
  const [reportId,choose]=useState(tasks[0].id)
  const props={lang,t,progress,patch,notify}
  const complaint=()=>{choose(task?.id??tasks[0].id);setReason(0);show('report')}
  return <>
    {!task&&route!=='progress'&&route!=='saved'&&<Landscape/>}
    <a className="skip" href="#main" onClick={e=>{e.preventDefault(); document.querySelector('main')?.focus()}}>{t('К содержанию','Мазмұнға өту')}</a>
    <header className="wrap"><div className="shell">
      <a className="brand" href="#"><img width="38" height="38" src="./mark.svg" alt=""/>Qara AI</a>
      <nav aria-label={t('Основное меню','Басты мәзір')}>{links.map(({id,icon:Icon,text})=>
        <a key={id} href={'#'+id} onClick={e=>{
          if(id==='catalog'&&(!route||route==='catalog')){
            e.preventDefault();document.getElementById('catalog')?.scrollIntoView()
          }
        }} aria-current={route===id||!route&&id==='catalog'?'page':undefined}><Icon/>{text}</a>)}</nav>
      <div className="locale">
        <div className="switch">{(['ru','kk'] as const).map(l=>
          <button key={l} aria-pressed={lang===l} onClick={()=>{notify('');set(a=>({...a,lang:l}))}}>{l==='ru'?'RU':'KZ'}</button>)}</div>
        <button className="profileBtn" data-testid="account" onClick={()=>show('account')} title={profile?.name??t('Войти','Кіру')}><UserRound/><span>{profile?.name??t('Войти','Кіру')}</span></button>
        {task?<a className="lime headAction" href="#catalog">{t('Все задачи','Барлық тапсырмалар')}</a>:
          <button className="lime headAction" onClick={()=>{location.hash=entryTask.id}}>{draft?t('Продолжить','Жалғастыру'):t('Начать практику','Практиканы бастау')}<ArrowUpRight/></button>}
      </div>
    </div></header>
    <main id="main" className="wrap" tabIndex={-1} key={profile?.name??''}>
      {diskError&&<p className="warning" role="alert">{diskError==='damaged'
        ?t('Некоторые данные повреждены. Восстановили только целые записи.','Кейбір деректер бүлінген. Тек жарамды жазбалар қалпына келтірілді.')
        :t('Хранилище недоступно. Изменения могут не сохраниться. Скопируйте решение перед выходом.','Сақтау орны қолжетімсіз. Өзгерістер сақталмауы мүмкін. Шықпас бұрын шешімді көшіріңіз.')}</p>}
      {task?<Workspace key={task.id} {...props} task={task} complaint={complaint}/>:
        route==='progress'?<ProgressView {...props} storageIssue={!!diskError} clear={()=>show('clear')}/>:
        <Catalog {...props} key={route} saved={route==='saved'} about={()=>show('about')}/>}
    </main>
    <footer className="wrap"><span>Qara AI / YouthEra 2026</span>
      <button onClick={()=>show('source')}>{t('Данные и безопасность','Деректер мен қауіпсіздік')}</button>
      <button onClick={complaint}><Flag/>{t('Пожаловаться','Шағымдану')}</button>
    </footer>
    {notice&&<div className="toast" role="status"><Check/>{notice}</div>}
    {modal==='account'&&<Modal title={profile?t('Мой профиль','Менің профилім'):t('Профиль Qara AI','Qara AI профилі')} t={t} close={()=>show('')}>
      <Account state={state} t={t} profile={profile} change={change} close={()=>show('')} flush={flush}/>
    </Modal>}
    {modal==='about'&&<Modal title={t('Как это работает','Қалай жұмыс істейді')} t={t} close={()=>show('')}>
      <ol className="steps">
        <li>{t('Выберите учебную задачу. Изучите условия и открытые примеры. Регистрация не нужна.','Оқу тапсырмасын таңдаңыз. Шарттары мен ашық мысалдарын қараңыз. Тіркелу қажет емес.')}</li>
        <li>{t('Запустите базовое решение, измените функцию на JavaScript и сравните результаты. Для демонстрации есть эталон.','Бастапқы шешімді іске қосып, JavaScript функциясын өзгертіңіз. Нәтижелерді салыстырыңыз. Үлгі шешім де бар.')}</li>
        <li>{t('Пройдите порог и приложите ссылку на код. Запрос сохранится в демо-очереди. Вы сами выбираете, кому его передать.','Межеден өтіп, код сілтемесін қосыңыз. Өтінім демо кезекте сақталады. Кімге жіберуді өзіңіз таңдайсыз.')}</li>
      </ol>
      <p>{t('Компании и задачи тестовые. Это техническая проба без трудового договора.','Компаниялар мен тапсырмалар сынақ үшін жасалған. Бұл еңбек шартынсыз оқу тәжірибесі.')}</p>
      <button className="primary" onClick={()=>show('')}>{t('Вернуться к задачам','Тапсырмаларға оралу')}</button>
    </Modal>}
    {modal==='source'&&<Modal title={t('Данные и безопасность','Деректер мен қауіпсіздік')} t={t} close={()=>show('')}>
      <h3>{t('Что известно о регионе','Өңір туралы дерек')}</h3>
      <p>{t('−12 983 человека — сальдо межрегиональной миграции всей Карагандинской области за январь 2024 — июнь 2026. Включены все возрасты. По этой цифре нельзя судить о причинах отъезда выпускников города.','2024 жылғы қаңтар мен 2026 жылғы маусым аралығында бүкіл Қарағанды облысының өңіраралық көші-қон сальдосы −12 983 адам болды. Барлық жас тобы қамтылған. Бұл сан түлектердің қаладан кету себептерін көрсетпейді.')}</p>
      <a className="inlineLink" href="https://bes.media/news/zhit-mozhno-no-ne-hochetsya-kakie-regiony-kazahstana-bystree-teryayut-zhiteley/" target="_blank" rel="noreferrer">{t('БНС через BES.media, раздел 04 кейса YouthEra','ҰСБ деректері, BES.media және YouthEra кейсінің 04-бөлімі')}<ArrowUpRight/></a>
      <h3><ShieldCheck/>{t('Правила пробы','Сынақ ережелері')}</h3>
      <p>{t('Все компании, задачи и приглашения учебные. Трудового договора нет. До пилота нужно проверить организацию и инженера через официальный канал, назначить куратора жалоб и проводить встречи только в группе или публично.','Барлық компания, тапсырма және шақыру оқу мақсатында берілген. Еңбек шарты жоқ. Сынақ алдында ұйым мен инженерді ресми арна арқылы тексеріп, шағымдарға жауапты адамды тағайындау қажет. Кездесулер тек топта немесе қоғамдық орында өтеді.')}</p>
      <p>{serverMode?t('Гостевые данные хранятся в браузере. После входа код, прогресс, ссылки и отметки жалоб сохраняются на сервере.','Қонақ деректері браузерде сақталады. Жүйеге кіргенде код, нәтиже, сілтемелер және шағым белгілері серверде сақталады.'):t('Гостевой прогресс и зашифрованные профили хранятся в этом браузере.','Қонақ нәтижелері мен шифрланған профильдер осы браузерде сақталады.')} {t('Не вводите ИИН, телефон, домашний адрес или секретные ключи. Профиль можно удалить в его меню.','ЖСН, телефон, үй мекенжайы немесе құпия кілттерді енгізбеңіз. Профильді өз мәзірінен жоюға болады.')}</p>
      <button className="secondary" onClick={complaint}><Flag/>{t('Пожаловаться','Шағымдану')}</button>
    </Modal>}
    {modal==='report'&&<Modal title={t('Сообщить о проблеме','Мәселе туралы хабарлау')} t={t} close={()=>show('')}>
      <p>{t('Жалоба сохранится в разделе «Мой прогресс». Покажите её куратору или передайте через почту. В демо нет службы модерации.','Шағым «Нәтижелерім» бөлімінде сақталады. Оны жетекшіге көрсетіңіз немесе пошта арқылы жіберіңіз. Демо нұсқада модерация қызметі жоқ.')}</p>
      <label>{t('Задача','Тапсырма')}<select value={reportId} onChange={e=>choose(e.target.value as typeof reportId)}>{tasks.map(item=><option key={item.id} value={item.id}>{item.title[lang]}</option>)}</select></label>
      <label>{t('Причина','Себеп')}<select value={reason} onChange={e=>setReason(+e.target.value)}>{reasons.map((r,i)=><option key={r} value={i}>{r}</option>)}</select></label>
      <div className="actions"><button className="primary" onClick={()=>{patch(reportId,{complaint:reason});show('');notify(t('Жалоба добавлена в «Мой прогресс»','Шағым «Нәтижелерім» бөліміне қосылды'))}}>{t('Сохранить жалобу','Шағымды сақтау')}</button>
      <a className="secondary" href={'mailto:?subject=Qara%20AI&body='+encodeURIComponent(tasks.find(a=>a.id===reportId)?.title[lang]+' — '+reasons[reason])}>{t('Открыть письмо','Хат ашу')}</a></div>
    </Modal>}
    {modal==='clear'&&<Modal title={t('Удалить прогресс?','Нәтижелер өшірілсін бе?')} t={t} close={()=>show('')}>
      <p>{t('Решения, закладки, жалобы и запросы текущего пользователя будут удалены. Отменить это действие нельзя.','Қазіргі қолданушының шешімдері, бетбелгілері, шағымдары мен өтінімдері өшіріледі. Әрекетті қайтару мүмкін емес.')}</p>
      <div className="actions"><button className="secondary" onClick={()=>show('')}>{t('Отмена','Бас тарту')}</button>
      <button className="primary" onClick={()=>{set({lang,progress:{}});show('')}}><Trash2/>{t('Удалить всё','Барлығын өшіру')}</button></div>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
