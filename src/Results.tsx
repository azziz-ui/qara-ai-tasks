import {useState} from 'react'
import {ArrowRight,Check,CheckCircle2,ChevronDown,LockKeyhole,ShieldCheck,X,CircleAlert} from 'lucide-react'
import type {Task,Lang,Report,Outcome,Pair} from './model.ts'
import type {T} from './state.ts'

export function problem(error:string,t:T){
  switch(error){
    case 'load':return t('Движок проверки не загрузился за минуту. Проверьте соединение и повторите запуск.','Тексеру модулі бір минут ішінде жүктелмеді. Интернет байланысын тексеріп, қайта іске қосыңыз.')
    case 'syntax':return t('Синтаксическая ошибка. Проверьте скобки и кавычки.','Синтаксис қатесі. Жақша мен тырнақшаны тексеріңіз.')
    case 'timeout':return t('Время проверки истекло. Проверьте циклы и повторите запуск.','Тексеру уақыты бітті. Циклдерді тексеріп, қайта іске қосыңыз.')
    case 'runtime':return t('Ошибка выполнения. Проверьте функцию solve и обработку входных данных.','Орындау қатесі. solve функциясын және кіріс деректерінің өңделуін тексеріңіз.')
    case 'worker':return t('Не удалось выполнить проверку в браузере. Повторите запуск. Если ошибка останется, скопируйте код и обновите страницу.','Браузерде тексеру орындалмады. Қайта іске қосыңыз. Қате қайталанса, кодты көшіріп, бетті жаңартыңыз.')
    case 'size':return t('Превышен лимит размера. Сократите код, ввод или ответ.','Көлем шегінен асты. Кодты, кірісті немесе жауапты қысқартыңыз.')
    case 'invalid':return t('Ответ нарушает схему JSON. Сверьте поля и типы возвращаемого объекта с контрактом.','Жауап JSON схемасына сәйкес емес. Қайтарылған объектінің өрістері мен түрлерін шартпен салыстырыңыз.')
    default:return t('Ошибка выполнения. Проверьте solve и доступность модуля QuickJS.','Орындау қатесі. solve функциясы мен QuickJS модулінің қолжетімділігін тексеріңіз.')
  }
}
function Output({out,t,expected}:{out:Outcome,t:T,expected?:unknown}){
  const bad=!out.pass && expected && typeof expected==='object'?Object.keys(expected).filter(k=>
    !out.value||typeof out.value!=='object'||!Object.hasOwn(out.value,k)||Reflect.get(expected,k)!==Reflect.get(out.value,k)):[]
  const status=expected===undefined?t('Схема соблюдена','Схемаға сай'):out.pass?t('Пройден','Өтті'):
    bad.length?t('Отличия в полях ','Өзгеше өрістер ')+bad.join(', '):t('Ответ отличается от ожидаемого','Жауап күтілгеннен өзгеше')
  return <>
    {out.value!==undefined&&<pre>{JSON.stringify(out.value,null,2)}</pre>}
    {out.error?<p className="failText">{problem(out.error,t)}</p>:
      <span className={out.pass?'passText':'failText'}>{out.pass?<Check/>:<X/>}{status}</span>}
  </>
}
export function Diff({pair,t,expected}:{pair:Pair,t:T,expected?:unknown}){
  return <div className="diff" data-testid="diff">
    <div><strong>{t('До · шаблон','Бұрын · үлгі')}</strong><Output out={pair.before} expected={expected} t={t}/></div>
    <div><strong>{t('После · редактор','Кейін · редактор')}</strong><Output out={pair.after} expected={expected} t={t}/></div>
  </div>
}
export function Cases({task,lang,t,report}:{task:Task,lang:Lang,t:T,report?:Report}){
  const [failOnly,filter]=useState(false)
  const hidden=task.cases.filter(x=>x.hidden).length
  return <div className="cases">
    <div className="between">
      <strong>{task.cases.length-hidden} {t('открытых','ашық')} / {hidden} {t('скрытых','жасырын')}</strong>
      {report&&<label className="check"><input type="checkbox" checked={failOnly} onChange={e=>filter(e.target.checked)}/>{t('Только ошибки','Тек қателер')}</label>}
    </div>
    {!report&&<p className="small">{t('Скрытые входы и ответы станут видны после запуска.','Жасырын кірістер мен жауаптар іске қосылғаннан кейін көрінеді.')}</p>}
    {failOnly&&report?.after.passed===report?.after.total&&<p>{t('Ошибок нет','Қате жоқ')}</p>}
    {task.cases.map((entry,i)=>{
      const row=report?.rows.find(r=>r.id===entry.id)
      if(row&&failOnly&&row.after.pass)return null
      const hidden=entry.hidden&&!row
      const name=hidden?t('Скрытый тест','Жасырын тест'):entry.title[lang]
      const head=<>{row?(row.after.pass?<CheckCircle2 className="pass"/>:<CircleAlert className="fail"/>):entry.hidden?<LockKeyhole/>:<span className="caseId">{String(i+1).padStart(2,'0')}</span>}
        <span>{name}{hidden?' '+(i+1):''}</span>
        {entry.safety&&<ShieldCheck aria-label={t('Безопасность','Қауіпсіздік')}/>}
        {entry.hidden&&row&&<LockKeyhole aria-label={t('Скрытый','Жасырын')}/>}</>
      return hidden?<div key={entry.id} className="locked">{head}</div>:
        <details key={entry.id} className="case" open={row&&!row.after.pass&&report?.rows.find(r=>!r.after.pass)===row?true:undefined}>
          <summary>{head}<ChevronDown/></summary>
          <div className="caseInner">
            <span className="small">{entry.hidden?t('Ранее скрытый','Бұрын жасырын'):t('Открытый','Ашық')} · {entry.edge?t('Граничный случай','Шеткі жағдай'):t('Обычный случай','Қалыпты жағдай')}{entry.safety&&t(' / безопасность',' / қауіпсіздік')}</span>
            <pre>{entry.input}</pre>
            {row&&<Diff pair={row} t={t} expected={entry.expected}/>}
            <strong>{t('Ожидается','Күтілетін нәтиже')}</strong><pre>{JSON.stringify(entry.expected,null,2)}</pre>
            {(!row||!row.after.pass||!row.before.pass)&&<p className="hint">{entry.hint[lang]}</p>}
          </div>
        </details>
    })}
  </div>
}
export function Score({report,t,task,lang,next,baseline}:{report:Report,t:T,task:Task,lang:Lang,next:()=>void,baseline:boolean}){
  const {after,before,qualified}=report
  const keys=['accuracy','validity','edge','safety'] as const
  const names=[t('Точность','Дәлдік'),t('Схема JSON','JSON схемасы'),t('Граничные случаи','Шеткі жағдайлар'),t('Безопасность','Қауіпсіздік')]
  return <>
    <div className="scoreHead" data-testid="score" role="status">
      <strong>{after.passed}/{after.total} {t('тестов','тест')}</strong>
      <span className={qualified?'passText':'failText'}>{qualified?<CheckCircle2/>:<CircleAlert/>}{qualified?t('Зачёт','Өтті'):t('Нужны правки','Түзету қажет')}</span>
    </div>
    <p className="small">{baseline?t('В редакторе базовый шаблон. Обе колонки показывают запуск одного и того же кода.','Редакторда бастапқы үлгі тұр. Екі бағанда да бір кодтың нәтижесі көрсетілген.'):
      t('«До» — базовый шаблон. «После» — код из редактора.','«Бұрын» — бастапқы үлгі. «Кейін» — редактордағы код.')}</p>
    <table><thead><tr><th>{t('Метрика','Көрсеткіш')}</th><th>{t('До','Бұрын')}</th><th>{t('После','Кейін')}</th></tr></thead>
      <tbody>{keys.map((k,i)=><tr key={k}><td>{names[i]}</td><td>{before[k]}%</td><td><span className="pop">{after[k]}%</span></td></tr>)}</tbody>
    </table>
    {task.id==='guard'&&<p className="small">{t('Ложные тревоги среди допустимых операций','Рұқсат етілген операциялардағы жалған дабылдар')} {(['before','after'] as const).map(side=>{
      const clean=report.rows.filter((_,i)=>(task.cases[i].expected as {decision:string}).decision==='allow')
      return clean.filter(r=>['review','block'].includes((r[side].value as {decision?:string})?.decision||'')).length+'/'+clean.length
    }).join(' → ')}</p>}
    {qualified?<button className="primary full" onClick={next}>{t('Запросить разбор','Талдауға өтінім беру')}<ArrowRight/></button>:
    <p className="warning">{t('Нужна точность от','Қажетті дәлдік')} {task.threshold}%, {t('схема и безопасность по 100%, без сбоев.','схема мен қауіпсіздік 100%, қатесіз орындалу қажет.')}</p>}
    <Cases task={task} lang={lang} t={t} report={report}/>
  </>
}
