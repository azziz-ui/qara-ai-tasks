import {useRef,useState, type FormEvent} from 'react'
import {LockKeyhole,LogOut,Trash2,UserRound,Eye,EyeOff} from 'lucide-react'
import {decodeState,encodeState,initial,type State,type T} from './state.ts'
import * as vault from './vault.ts'

export const serverMode=document.querySelector('meta[name="qara-api"]')?.getAttribute('content')==='/api'
type Online={name:string,token:string}
export type Profile=Online|vault.Session

async function api(path:string,body:object,token?:string){
  const res=await fetch('/api/'+path,{method:'POST',redirect:'error',mode:'same-origin',credentials:'omit',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
  const result=await res.json()
  if(!res.ok)throw new Error(result.error)
  return result
}

export async function saveProfile(profile:Profile,data:string){
  if('token' in profile)await api('save',{data},profile.token)
  else await vault.save(profile,data)
}

type Props={t:T,state:State,profile:Profile|null,change:(user:Profile|null,state:State)=>void,
  flush:()=>Promise<boolean>,close:()=>void}
export function Account({t,state,profile,change,flush,close}:Props){
  const [signup,join]=useState(false)
  const [copy,setCopy]=useState(false)
  const [visible,reveal]=useState(false)
  const [deleting,confirm]=useState(false)
  const [busy,wait]=useState(false)
  const [error,warn]=useState('')
  const active=useRef(false)
  const count=Object.values(state.progress).filter(e=>e?.best!==undefined).length
  const hint=serverMode?t('Профиль и прогресс сохраняются на сервере.','Профиль мен нәтижелер серверде сақталады.'):
    t('Профиль доступен только в этом браузере. Очистка данных сайта удалит его.','Профиль тек осы браузерде ашылады. Сайт деректерін тазаласаңыз, ол өшеді.')
  async function perform(fn:()=>Promise<void>){
    if(active.current)return
    active.current=true
    wait(true);warn('')
    try{await fn()}catch(e){
      const messages:Record<string,string>={
        taken:t('Этот псевдоним уже занят.','Бұл бүркеншік ат бос емес.'),
        credentials:t('Неверный псевдоним или пароль.','Бүркеншік ат немесе құпиясөз қате.'),
        limit:t('Слишком много попыток. Повторите позже.','Әрекет саны тым көп. Кейін қайталаңыз.'),
        invalid:t('Проверьте формат имени и длину пароля.','Ат форматы мен құпиясөз ұзындығын тексеріңіз.'),
        unsaved:t('Сохранить изменения не удалось. Скопируйте код перед выходом.','Өзгеріс сақталмады. Шығар алдында кодты көшіріңіз.')
      }
      warn(messages[e instanceof Error?e.message:'']||t('Хранилище недоступно. Попробуйте ещё раз.','Сақтау орны қолжетімсіз. Қайталап көріңіз.'))
    }finally{active.current=false;wait(false)}
  }
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const name=String(form.get('name')).trim(),password=String(form.get('password'))
    const data=encodeState({lang:state.lang,progress:copy?state.progress:{}})
    void perform(async()=>{
      if(!/^[A-Za-z0-9_-]{3,24}$/.test(name)||password.length<8||password.length>128)throw Error('invalid')
      if(serverMode){
        const result=await api(signup?'register':'login',signup?{name,password,data}:{name,password})
        change({name:result.name,token:result.token},decodeState(result.data))
      }else if(signup){
        change(await vault.register(name,password,data),decodeState(data))
      }else{
        const result=await vault.login(name,password)
        change(result.session,decodeState(result.data))
      }
    })
  }
  function exit(remove:boolean){
    if(!profile)return
    void perform(async()=>{
      if(!await flush()&&!remove)throw Error('unsaved')
      if('token' in profile)await api(remove?'remove':'logout',{},profile.token)
      else if(remove)await vault.remove(profile)
      change(null,initial())
    })
  }
  return <div className="account">
    {profile?<><div className="profileName"><UserRound/>{profile.name}</div>
      <p>{hint}</p>
      <p>{t('Задач с результатом','Нәтижесі бар тапсырмалар')} · {count}</p>
      {deleting?<><p>{t('Удалить профиль вместе со всеми решениями и закладками? Отменить это нельзя.','Профиль барлық шешімдер мен бетбелгілермен бірге өшірілсін бе? Оларды қалпына келтіру мүмкін емес.')}</p>
        <button className="primary" disabled={busy} onClick={()=>exit(true)}>{t('Подтвердить удаление','Жоюды растау')}</button>
        <button disabled={busy} onClick={()=>confirm(false)}>{t('Отмена','Бас тарту')}</button></>:
        <><button className="primary" disabled={busy} onClick={()=>exit(false)}><LogOut/>{t('Выйти','Шығу')}</button>
          <button className="quiet" disabled={busy} onClick={()=>confirm(true)}><Trash2/>{t('Удалить профиль','Профильді жою')}</button></>}
    </>:<>
      <div className="switch">{[false,true].map(mode=><button type="button" key={String(mode)} aria-pressed={mode===signup} disabled={busy}
        onClick={()=>{join(mode);warn('');reveal(false);setCopy(false)}}>{mode?t('Регистрация','Тіркелу'):t('Вход','Кіру')}</button>)}</div>
      <p className="accountHint"><LockKeyhole/>{hint}</p>
      <form onSubmit={submit} key={String(signup)}>
        <label>{t('Псевдоним','Бүркеншік ат')}<input name="name" required autoComplete="username" minLength={3} maxLength={24} placeholder="qara_dev" autoCapitalize="none" spellCheck={false}/></label>
        <small>{t('3–24 символа, латиница, цифры, _ и -','3–24 таңба, латын әріптері, сандар, _ және -')}</small>
        <label>{t('Пароль','Құпиясөз')}<input type={visible?'text':'password'} name="password" required minLength={8} maxLength={128}
          autoComplete={signup?'new-password':'current-password'} placeholder={t('От 8 символов','Кемінде 8 таңба')}/></label>
        <button type="button" className="reveal" aria-pressed={visible} aria-label={t('Показать пароль','Құпиясөзді көрсету')} onClick={()=>reveal(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
        {signup&&<small>{t('Задайте уникальный пароль. Восстановить его нельзя.','Бірегей құпиясөз ойлаңыз. Оны қалпына келтіру мүмкін емес.')}</small>}
        {signup&&Object.keys(state.progress).length>0&&<label className="copyGuest"><input type="checkbox" checked={copy} onChange={e=>setCopy(e.target.checked)}/>{t('Скопировать гостевой прогресс и код в профиль','Қонақ нәтижелері мен кодын профильге көшіру')}</label>}
        <button className="lime" disabled={busy}>{busy?t('Подождите…','Күтіңіз…'):signup?t('Создать профиль','Профиль құру'):t('Войти','Кіру')}</button>
      </form>
      <button className="quiet" disabled={busy} onClick={close}>{t('Продолжить без входа','Кірмей жалғастыру')}</button>
    </>}
    {error&&<p role="alert">{error}</p>}
  </div>
}
