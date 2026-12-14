import {ArrowDown, ArrowUpRight, CircleHelp, Plus} from 'lucide-react'
import {tasks} from './tasks.ts'
import {City} from './City.tsx'
import type {T} from './state.ts'

const checks=tasks.reduce((total,task)=>total+task.cases.length,0)
const hours=tasks.map(task=>task.hours)
const shortest=Math.min(...hours)
const longest=Math.max(...hours)
const byThreshold=[...tasks].sort((a,b)=>a.threshold-b.threshold)

function PixelIcon({type}:{type:'code'|'tests'|'hours'}){
  return <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true" className="pixelIcon">
    {type==='code'?<>
      <path fill="currentColor" d="M2 3h20v2h2v14h-2v2H2v-2H0V5h2z"/>
      <path fill="var(--lime)" d="M2 5h20v3H2zM5 10h2v2H5zm2 2h2v2H7zm2 2h2v1H9zm-2 1h2v2H7zm-2 2h2v2H5zm7-1h6v2h-6z"/>
      <path fill="currentColor" d="M4 6h2v1H4zm4 0h2v1H8z"/>
    </>:type==='tests'?<>
      <path fill="currentColor" d="M3 2h13v2h2v2h2v14h-2v2H3v-2H1V4h2z"/>
      <path fill="white" d="M4 5h10v4h4v10H4z"/>
      <path fill="currentColor" d="M6 7h6v2H6zm0 4h9v2H6zm0 4h6v2H6zM14 12h8v2h2v7h-2v2h-8v-2h-2v-7h2z"/>
      <path fill="var(--lime)" d="M14 17h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm2-2h2v2h-2z"/>
    </>:<>
      <path fill="currentColor" d="M3 1h18v3H3zm0 19h18v3H3zM5 4h2v4H5zm12 0h2v4h-2zM7 8h2v2H7zm8 0h2v2h-2zm-6 2h6v4H9zm-2 4h2v2H7zm8 0h2v2h-2zM5 16h2v4H5zm12 0h2v4h-2zm-8 2h6v2H9zm2-2h2v2h-2zM9 6h6v2H9z"/>
    </>}
  </svg>
}

export function PracticeHero({t,about}:{t:T,about:()=>void}){
  return <>
    <section className="hero" data-enter aria-labelledby="hero-title">
      <City/>
      <div className="intro">
        <div className="byline"><i aria-hidden="true"/>{t('Практика без регистрации','Тіркелусіз тәжірибе')}</div>
        <h1 id="hero-title">{t('AI-задачи','Қарағандының')}<br/>{t('Караганды','ЖИ тапсырмалары')}</h1>
        <p>{t('Решите задачу на JavaScript, проверьте код в браузере и подготовьтесь к разбору с инженером.','JavaScript тілінде тапсырманы орындаңыз, кодты браузерде тексеріп, инженермен талдауға дайындалыңыз.')}</p>
        <div className="launch">
          <button className="lime" onClick={()=>document.getElementById('catalog')?.scrollIntoView()}>{t('Выбрать задачу','Тапсырма таңдау')}<ArrowDown/></button>
          <button className="explain" onClick={about}><CircleHelp/>{t('Как это работает','Қалай жұмыс істейді')}</button>
        </div>
      </div>
    </section>
    <section className="highlights" aria-label={t('О задачах','Тапсырмалар туралы')}>
      <div className="figures">
        <div className="fact">
          <div><strong>{tasks.length}</strong><span>{t('инженерные задачи','инженерлік тапсырма')}</span></div>
          <PixelIcon type="code"/>
        </div>
        <div className="fact">
          <div><strong>{checks}</strong><span>{t('тестов для проверки кода','кодты тексеруге арналған тест')}</span></div>
          <PixelIcon type="tests"/>
        </div>
      </div>
      <div className="duration fact">
        <div><strong>{shortest}–{longest} <small>{t('ч','сағ')}</small></strong><span>{t('на одну задачу','бір тапсырмаға')}</span></div>
        <PixelIcon type="hours"/>
      </div>
    </section>
  </>
}

export function Questions({t}:{t:T}){
  const answers=[
    [t('С какой задачи начать?','Қай тапсырмадан бастау керек?'),
     t('Начните с доставки. Откройте базовый шаблон и запустите тесты. В первой ошибке сравните поля ответа с ожидаемыми. Если застряли, загрузите эталон и изучите, как он распознаёт адрес.','Алдымен жеткізу тапсырмасын таңдаңыз. Бастапқы үлгіні ашып, тесттерді іске қосыңыз. Бірінші қатедегі жауап өрістерін күтілген нәтижемен салыстырыңыз. Қиналсаңыз, үлгі шешімнің мекенжайды қалай танитынын қарап шығыңыз.')],
    [t('Как получить зачёт?','Тапсырмадан қалай өтуге болады?'),
     t('Наберите нужную точность и пройдите все проверки схемы и безопасности без сбоев. Если изменить код, тесты нужно запустить снова. Свой пример можно проверить в стресс-тесте. На оценку он не влияет.','Қажетті дәлдікке жетіп, схема мен қауіпсіздік тесттерінің бәрінен қатесіз өтіңіз. Кодты өзгертсеңіз, тесттерді қайта іске қосыңыз. Өз мысалыңызды стресс-тестте тексеруге болады. Ол бағаға әсер етпейді.')],
    [t('Кто получит моё решение?','Шешімімді кім көреді?'),
     t('Компания не получает демо-запрос автоматически. После зачёта можно скачать текст со ссылкой на код и самостоятельно отправить его проверенному инженеру. Если вам нет 18 лет, договоритесь с куратором о групповом разборе.','Демо өтінім компанияға автоматты түрде жіберілмейді. Тапсырмадан өткен соң код сілтемесі бар мәтінді жүктеп, тексерілген инженерге өзіңіз жібере аласыз. 18 жасқа толмаған болсаңыз, жетекшіңізбен топтық талдауды келісіңіз.')],
    [t('Это работа в компании?','Бұл компаниядағы жұмыс па?'),
     t('Это учебная проба без трудового договора. Задачи и компании вымышлены, данные синтетические. Тесты выполняют ваш код прямо на устройстве.','Бұл еңбек шартынсыз оқу тәжірибесі. Тапсырмалар мен компаниялар ойдан шығарылған, деректер жасанды. Тесттер кодты құрылғыңызда орындайды.')]
  ]
  return <section className="how" aria-labelledby="how-title">
    <div>
      <h2 id="how-title">{t('Как проходит практика','Тәжірибе қалай өтеді')}</h2>
      {answers.map(([question,answer])=><details key={question}>
        <summary>{question}<Plus aria-hidden="true"/></summary>
        <p>{answer}</p>
      </details>)}
    </div>
    <div className="passInfo">
      <h3>{t('Порог прохождения','Өту межесі')}</h3>
      <p>{t('Выберите порог точности, чтобы открыть задачу.','Тапсырманы ашу үшін дәлдік межесін таңдаңыз.')}</p>
      <div className="levels">{byThreshold.map(task=>
        <button key={task.id} style={{height:task.threshold+'%'}} onClick={()=>{location.hash=task.id}}>
          <span>{task.threshold}%</span><b>{task.stack}<ArrowUpRight/></b>
        </button>)}</div>
    </div>
  </section>
}
