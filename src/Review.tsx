import {useState} from 'react'
import {ArrowRight, ArrowUpRight, CheckCircle2, Download, FileCode2, LockKeyhole, Mail, Send, Trash2, UserRoundCheck} from 'lucide-react'
import {tasks} from './tasks.ts'
import {TaskIcon, type Common} from './Catalog.tsx'
import type {Task} from './model.ts'
import {category,createReview,requestText,reviewLabel,type Review} from './state.ts'

function Request(props:Common & {task:Task,review:Review}){
  const {lang,t,task,review:r,patch,notify}=props
  const text=requestText(task,lang,r)
  function decide(status:Review['status']){
    patch(task.id,{review:{...r,status}})
    notify(t('Статус демо-запроса обновлён','Демо өтінім күйі жаңартылды'))
  }
  function download(){
    const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
    const a=document.createElement('a')
    a.href=url;a.download='qara-'+task.id+'.txt';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  return <div className="request">
    <h3><CheckCircle2/>{reviewLabel(r.status,t)}</h3>
    <p>{t('Демо-запрос в этом браузере. Компания его не получала.','Бұл браузердегі демо өтінім. Компанияға жіберілген жоқ.')}</p>
    <p className="small">{new Date(r.date).toLocaleDateString(lang==='ru'?'ru-KZ':'kk-KZ')} / {r.metrics.accuracy}% / {r.demo?t('С эталоном','Үлгімен'):t('Свой код','Өз кодыңыз')}</p>
    <div className="url">{r.link}</div>
    {r.status==='invite'&&<p className="success">{t('Демо-приглашение на групповой разбор. Подготовьте один сложный пример и объясните своё решение. Встреча не назначена.','Топтық талдауға демо шақыру. Бір күрделі мысал дайындап, шешімді түсіндіріңіз. Кездесу тағайындалмады.')}</p>}
    {r.status==='revise'&&<p className="warning">{t('Добавьте обработку ещё одного граничного случая и отправьте решение повторно.','Тағы бір шеткі жағдайды өңдеп, шешімді қайта жіберіңіз.')}</p>}
    <details><summary><UserRoundCheck/>{t('Режим инженера • демо','Инженер режимі • демо')}</summary>
      <p>{t('Проверьте отправленную версию и выберите ответ. Он изменит статус только на этом устройстве.','Жіберілген нұсқаны қарап, жауапты таңдаңыз. Күйі тек осы құрылғыда өзгереді.')}</p>
      <pre>{r.code}</pre>
      <div className="actions">
        <button className="primary" disabled={r.status==='invite'} onClick={()=>decide('invite')}>{t('Пригласить на разбор','Талдауға шақыру')}</button>
        <button className="secondary" disabled={r.status==='revise'} onClick={()=>decide('revise')}>{t('На доработку','Түзетуге қайтару')}</button>
      </div>
    </details>
    <details><summary><Mail/>{t('Передать реальный запрос','Нақты өтінімді жіберу')}</summary>
      <p>{t('Проверьте получателя и ссылку. В письмо войдёт только текст ниже. Вы сами укажете адрес и отправите письмо. Несовершеннолетним нужен куратор.','Алушы мен сілтемені тексеріңіз. Хатта тек төмендегі мәтін болады. Мекенжайды өзіңіз көрсетіп, хатты өзіңіз жібересіз. Кәмелетке толмағандарға жетекші қажет.')}</p>
      <p><a className="inlineLink" target="_blank" rel="noreferrer" href={'https://terricon.kz/'+(lang==='kk'?'kz':'ru')+'/about'}>Terricon Valley <ArrowUpRight/></a> — {t('местный IT-хаб. Можно уточнить, есть ли открытые разборы. Партнёрства нет.','жергілікті IT хаб. Ашық талдаулар туралы сұрауға болады. Серіктестік жоқ.')}</p>
      <pre>{text}</pre>
      <div className="actions"><button className="secondary" onClick={download}><Download/>{t('Скачать запрос','Өтінімді жүктеу')}</button>
        <a href={'mailto:?subject='+encodeURIComponent('Qara AI / '+task.title[lang])+'&body='+encodeURIComponent(text)} className="primary"><Mail/>{t('Создать письмо','Хат дайындау')}</a>
      </div>
    </details>
  </div>
}
export function ReviewForm(props:Common & {task:Task}){
  const {t,task,progress,patch,notify}=props
  const entry=progress[task.id]
  const [url,change]=useState('')
  const [error,setError]=useState(false)
  const report=entry?.report
  const review=entry?.review
  return <div className="review">
    <h2>{t('Запрос на разбор','Талдауға өтінім')}</h2>
    <p>{category(task,t)} / {t('Караганда, демо-компания','Қарағанды, демо компания')}</p>
    {review&&<Request {...props} review={review}/>}
    {report?.qualified && (!review || review.code!==entry?.code || review.status==='revise')?
      <form onSubmit={e=>{
        e.preventDefault()
        const snapshot=createReview(task,entry,url)
        if(!snapshot){setError(true);return}
        patch(task.id,{review:snapshot})
        change('');setError(false)
        notify(t('Запрос добавлен в демо-очередь','Өтінім демо кезекке қосылды'))
      }} noValidate>
      <p>{t('Запрос попадёт в локальную очередь демо-инженера. Отсюда можно экспортировать его для реального разбора.','Өтінім демо инженердің жергілікті кезегіне түседі. Нақты талдау үшін оны экспорттай аласыз.')}</p>
      <label>{t('Ссылка на решение или GitHub','Шешім немесе GitHub сілтемесі')}
        <input type="url" inputMode="url" placeholder="https://github.com/…" autoComplete="off" spellCheck={false} required aria-invalid={error}
        value={url} onChange={e=>{change(e.target.value);setError(false)}}/></label>
      <p className="small">{t('Только публичный учебный код. Уберите личные данные и ключи доступа.','Тек ашық оқу коды. Жеке деректер мен кіру кілттерін алып тастаңыз.')}</p>
      {error&&<p role="alert" className="warning">{t('Укажите прямую HTTPS-ссылку на код до 300 символов без логина, пароля, ключей, параметров и фрагмента.','Кодқа 300 таңбадан аспайтын тікелей HTTPS сілтемесін көрсетіңіз. Логин, құпиясөз, кілт, параметр мен фрагментті алып тастаңыз.')}</p>}
      <button className="primary" type="submit"><Send/>{review?t('Заменить запрос','Өтінімді ауыстыру'):t('Отправить на ревью','Тексеруге жіберу')}</button>
      </form>:(!review||review.status==='revise'||review.code!==entry?.code)&&<p className="warning"><LockKeyhole/>{t('Для отправки пройдите тесты на','Жіберу үшін тесттен кемінде')} {task.threshold}% {t('или выше. Нужны 100% по схеме и безопасности, без сбоев.','жинаңыз. Схема мен қауіпсіздік бойынша 100% және қатесіз орындалу қажет.')}</p>}
  </div>
}
export function ProgressView(props:Common & {clear:()=>void,storageIssue?:boolean}){
  const {t,lang,progress,clear}=props
  const active=tasks.filter(task=>progress[task.id]?.code!==undefined||progress[task.id]?.review)
  return <section className="progress">
    <div className="between"><h1>{t('Мой прогресс','Нәтижелерім')}</h1>
      {(props.storageIssue||Object.keys(progress).length>0)&&<button className="quiet" onClick={clear}><Trash2/>{t('Очистить данные','Деректерді тазарту')}</button>}</div>
    <p>{t('Черновики и запросы хранятся только в этом браузере.','Жобалар мен өтінімдер тек осы браузерде сақталады.')}</p>
    {!active.length&&<div className="empty"><FileCode2/><h3>{t('Пока нет решений','Әзірге шешім жоқ')}</h3>
      <a className="primary" href="#">{t('Выбрать задачу','Тапсырма таңдау')}<ArrowRight/></a></div>}
    {active.map(task=>{
      const e=progress[task.id]!
      return <article key={task.id} className="panel progressRow"><div className="cardTop">
        <TaskIcon task={task}/><div><h3>{task.title[lang]}</h3><span className="small">{e.best===undefined?t('Черновик','Жоба'):t('Лучший результат','Үздік нәтиже')+' '+e.best+'%'}</span></div>
        <a className="secondary" href={'#'+task.id}>{t('Открыть','Ашу')}<ArrowRight/></a></div>
        {e.review&&<Request {...props} task={task} review={e.review}/>}
      </article>
    })}
    {tasks.filter(x=>progress[x.id]?.complaint!==undefined).map(x=><p className="warning" key={x.id}>{x.title[lang]} — {t('жалоба сохранена локально','шағым құрылғыда сақталды')}. {props.t('Причина','Себеп')} — {[t('Личные данные','Жеке деректер'),t('Личная встреча','Оңаша кездесу'),t('Неоплачиваемая работа','Ақысыз жұмыс'),t('Ошибка задания','Тапсырма қатесі')][progress[x.id]!.complaint!]}</p>)}
  </section>
}
