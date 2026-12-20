import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet,LayoutDashboard,Sprout,RefreshCw,Check,History,Clock3,Wind,CloudMoon,Plus,
  Zap,ZapOff,RotateCcw,CheckCircle2,X,Share2,
  Database,TriangleAlert,WifiOff,ShieldCheck,CloudCheck,CircleHelp,Timer,ArrowUpRight} from 'lucide-react'
import * as api from './client'
import {clock,length,seed,remote,service} from './client'
import {Timeline,Fields,Log,Editor,Outlook,current} from './schedule'
import {Farmer,Invite} from './turns'
import night from './night.svg'
const blackout=btoa(atob(night).replaceAll('#ffce78','#142c3b').replaceAll('#fdd584','#142c3b'))

function Conditions({run}){
  const w=run.weather, paused=run.status==='PAUSED'
  return <aside className="card conditions">
    <div className="row"><h2>Night conditions</h2><span className="tag">Simulated</span></div>
    <div className="weather"><CloudMoon size={38} strokeWidth={1.5}/><strong>{w.temp_c}°C</strong>
      <div><span><Droplet/>Dew point {w.dew_point_c}°C</span><span><Wind/>Wind {w.wind_kmh} km/h</span></div></div>
    <p className="source">Forecast · 17 Dec 2026 at {w.source_time.slice(11,16)} IST</p>
    <div className="row power"><strong>{paused?<ZapOff/>:<Zap/>}Power window</strong><b>{length(180-run.at_min)} left</b></div>
    <div className="meter"><div style={{width:100*(180-run.at_min)/180+'%'}}/></div>
    <div className="row tiny"><span>20:00</span><span>{paused?'Interrupted':'23:00 IST'}</span></div>
  </aside>
}

function Modal({title,close,children}){
  const ref=useRef()
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[])
  return <dialog ref={ref} aria-label={title} onCancel={close} className="modal">
    <div className="row"><h2>{title}</h2><button aria-label="Close" onClick={close}><X/></button></div>
    {children}
  </dialog>
}

function App(){
  const [run,setRun]=useState(remote?null:api.sample)
  const [busy,setBusy]=useState(true),[error,setError]=useState(''),[stale,setStale]=useState(false)
  const [view,setView]=useState(remote?'Farmer':'Operator'),[field,setField]=useState('C'),[dialog,open]=useState('')
  const [delay,changeDelay]=useState(45),[minutes,setMinutes]=useState(1)
  const lock=useRef(false),epoch=useRef(0),complete=useRef(false)
  const receive=state=>{
    complete.current=state.status==='CLOSED'
    setRun(old=>old&&old.run_id===state.run_id&&old.version>state.version?old:state)
    setStale(false)
  }
  async function task(fn){
    if(lock.current)return
    lock.current=true;epoch.current++;setBusy(true);setError('')
    try{const state=await fn();if(state)receive(state);return true}
    catch(e){
      if(e.current)receive(e.current)
      else if(!e.code||[401,403,410].includes(e.code))setStale(true)
      setError(e.message)
      return false
    }finally{lock.current=false;setBusy(false)}
  }
  const refresh=()=>task(api.read)
  useEffect(()=>{
    refresh()
    let polling=false
    async function sync(){
      if(lock.current||polling||!api.hasSession()||document.hidden||complete.current)return
      const tag=epoch.current
      polling=true
      try{const next=await api.read();if(tag===epoch.current){receive(next);setError('')}}
      catch(e){if(tag===epoch.current){setError(e.message);setStale(true)}}
      finally{polling=false}
    }
    function offline(){setStale(true);setError('Offline. The last saved plan may have changed. Refresh before acting.')}
    const timer=setInterval(sync,10000)
    const events={focus:sync,online:sync,offline,visibilitychange:sync}
    for(const [k,fn] of Object.entries(events))window.addEventListener(k,fn)
    return ()=>{clearInterval(timer);for(const [k,fn] of Object.entries(events))window.removeEventListener(k,fn)}
  },[])
  function go(tab){setView(tab);open('');window.scrollTo(0,0)}
  function select(id){setField(id);go('Farmer')}
  async function ensure(){
    if(api.hasSession())return run
    const state=await api.create()
    receive(state)
    return state
  }
  async function invite(id){
    if(!api.hasSession()&&!await task(ensure))return
    setField(id);open('Share field '+id)
  }
  async function create(input){
    if(await task(()=>api.create(input))){changeDelay(45);go('Operator')}
  }
  async function act(kind,params={},id){
    if(await task(async()=>api.send(await ensure(),kind,params,id))){
      open('')
      if(kind==='POWER_OFF')changeDelay(Math.min(45,180-run.at_min))
    }else open('')
  }
  async function shortcut(){
    await task(async()=>{
      let next=await api.send(await ensure(),'APPROVE')
      receive(next)
      next=await api.send(next,'PROGRESS',{field_id:'A',done_min:45,at_min:45})
      receive(next);changeDelay(45)
      return api.send(next,'POWER_OFF')
    })
  }
  function record(n){
    const f=run.fields.find(f=>f.id===turn.field_id)
    act('PROGRESS',{field_id:f.id,done_min:f.done_min+n,at_min:run.at_min+n})
  }
  const paused=run?.status==='PAUSED',closed=run?.status==='CLOSED',proposed=run?.status==='PROPOSED'
  const turn=run&&!remote?current(run):null
  const left=turn?turn.end_min-run.at_min:0,id=turn?.field_id
  const v=run?.version, finished=run?.metrics?.confirmed
  const approved=run?.status==='APPROVED'&&turn
  const receipt=approved&&run.acknowledgements[id]
  const standard=v===1&&!remote&&run.fields.every((f,i)=>['id','need_min','due_min','priority'].every(k=>f[k]===seed.fields[i][k]))
  const revised=run?.outages?.length>0
  const ready=!busy&&!stale
  return <>
    <header><div className={'shell top '+(remote?'remote':'')}>
      <div className="brand"><span><Droplet size={24} fill="currentColor"/></span>Raat Paani</div>
      {!remote&&<nav>{[['Operator',LayoutDashboard],['Farmer',Sprout],['Activity',History]].map(([label,Icon])=><button key={label} aria-pressed={view===label} onClick={()=>{if(label==='Farmer'&&id)setField(id);go(label)}}><Icon/>{label}</button>)}</nav>}
      <div className="tools">
        <button title="Refresh plan" aria-label="Refresh plan" disabled={busy} onClick={refresh}><RefreshCw className={busy?'spin':''}/></button>
        {!remote&&<button className="new" onClick={()=>open('New plan')}><Plus/>New plan</button>}
      </div>
    </div></header>
    <main className="shell">
      <div className="row heading"><div><div className="eyebrow">17 December · Winter simulation</div><h1>{view==='Operator'?'Pump schedule':view==='Farmer'?'Your pump turn':'Run history'}</h1></div>
        <div className="date"><Clock3/>{run?clock(run.at_min):'—'} IST<span/><strong className={stale?'offline':''}>{stale?<WifiOff/>:<CloudCheck/>}{stale?'Offline':run?.expires_at?service:'Preview'}</strong></div>
      </div>
      {error&&<div role="alert" className="notice"><TriangleAlert/>{error}<button onClick={refresh}>Retry</button>{!remote&&<button onClick={()=>create(seed)}>New run</button>}</div>}
      {!run?(!error&&<p>Checking your turn…</p>):view==='Farmer'?
        <Farmer run={run} field={field} select={select} act={act} busy={!ready} error={stale} refresh={refresh} invite={invite} back={()=>go('Operator')}/>
      :view==='Activity'?<Log run={run}/>:<>
        <div className="overview">
          <section className={'hero '+(paused?'dark':'')} style={{backgroundImage:'linear-gradient(90deg,#0a2835d9,transparent 82%),url(data:image/svg+xml;base64,'+(paused?blackout:night)+')'}}>
            <div className="kicker"><span className="dot"/>{paused?'Awaiting restoration':closed?'Window summary':proposed?(revised?'Revision needs approval':'Plan needs approval'):receipt?'Farmer confirmed':'Approved turn'}</div>
            <h1>{paused?'Power is off':closed?finished.completed+' of 4 complete':'Field '+id+(proposed?' goes first':' is active')}</h1>
            <p>{paused?'All old turn times are cancelled.':closed?finished.points+' points · '+run.deferred.length+' deferred':clock(turn.start_min)+' – '+clock(turn.end_min)+' IST  ·  '+left+' min remaining'}</p>
            <div className="actions">
              {proposed&&<button className="primary" disabled={!ready} onClick={()=>act('APPROVE')}><CheckCircle2/>{revised?'Approve revision':'Approve plan'}</button>}
              {standard&&<button className="ghost" disabled={!ready} title="Approve, complete A and cut power at 20:45" onClick={shortcut}><ZapOff/>Try outage</button>}
              {approved&&<><button className="primary" disabled={!ready} onClick={()=>record(left)}><Check/>Finish {id} · {left} min</button><button className="ghost" disabled={!ready} onClick={()=>act('POWER_OFF')}><ZapOff/>Power off</button></>}
              {paused&&<div className="frozen"><ShieldCheck/> {run.fields.reduce((n,f)=>n+f.done_min,0)} confirmed minutes preserved</div>}
              {closed&&<><button className="primary" onClick={()=>open('New plan')}><RotateCcw/>New plan</button><button className="ghost" onClick={()=>go('Activity')}><History/>View history</button></>}
            </div>
          </section>
          <Conditions run={run}/>
        </div>
        {standard&&<div className="guide"><Zap/><span><b>Who still gets a turn if power fails?</b> Choose “Try outage” to finish A, cut power at 20:45 and explore different restart times.</span></div>}
        {approved&&<div className="guide receipt"><Sprout/><div><b>Field {id} · {receipt?'Confirmed':'Awaiting confirmation'}</b><span>{receipt?'Receipt received. Record work separately.':'Open this turn on another phone.'}</span></div>
          <div className="controls"><button onClick={()=>invite(id)} disabled={!ready}><Share2/>Share turn</button><button onClick={()=>select(id)}>Farmer view <ArrowUpRight/></button>
          {left>1&&<button disabled={!ready} onClick={()=>{setMinutes(Math.min(left-1,15));open('Record partial work')}}><Timer/>Partial work</button>}</div></div>}
        {paused&&<Outlook run={run} delay={Math.min(delay,180-run.at_min)} setDelay={changeDelay} busy={!ready} restore={()=>act('POWER_ON',{at_min:run.at_min+Math.min(delay,180-run.at_min)})}/>}
        <Timeline key={run.run_id+run.status} run={run} select={select}/>
        <Fields run={run} select={select} invite={invite} edit={()=>open('Edit requests')}/>
      </>}
      {run&&<footer><span><Database/>{run.expires_at?service+' · v'+run.version:'Example plan'}</span><span>Fictional fields · No pump control</span>
        <button onClick={()=>open('About this simulation')}><CircleHelp/>How it works</button></footer>}
    </main>
    {dialog&&<Modal title={dialog} close={()=>open('')}>
      {dialog.startsWith('Share')?<Invite field={field}/>:dialog==='Record partial work'?
      <form className="edit" onSubmit={e=>{e.preventDefault();record(minutes)}}>
        <p>Confirm time spent on field {id}. This advances the clock by the same amount. You can cut power after saving.</p>
        <label>Minutes completed<input type="number" min="1" max={left-1} required value={minutes||''} onChange={e=>setMinutes(Number(e.target.value))}/></label>
        <button className="primary full" disabled={!ready||!turn}>Save through {clock(run.at_min+minutes)}</button></form>
      :dialog==='About this simulation'?<div className="explain"><p>Four fields share one pump from 20:00 to 23:00 IST. The weather and clock are simulated. No hardware is connected.</p><p>The scheduler checks every feasible order. It maximises the priority of completed turns, then the number of fields served, past misses, deadline and field ID. Points are coordinator choices, not measured crop outcomes.</p><p>Power off retires all open turns. Move the restoration slider to preview a new plan before approving it.</p><p>Sessions expire in 24 hours. Anyone with a field link can acknowledge that field only. Use fictional data.</p></div>
      :<Editor run={dialog==='New plan'?seed:run} save={create} seed={seed} busy={busy}/>}
      {error&&<p role="alert">{error}</p>}
    </Modal>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
