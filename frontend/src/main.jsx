import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet,LayoutDashboard,Sprout,RefreshCw,Settings2,Check,Clock3,Wind,CloudMoon,
  Zap,ZapOff,ArrowRight,RotateCcw,CheckCircle2,ClockAlert,X,CalendarDays,Volume2,Pause,Languages,
  ChevronRight,ArrowLeft,ChartNoAxesColumn,Database,TriangleAlert} from 'lucide-react'
import * as client from './client'
import night from './night.svg'

const time=m=>String(20+Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const duration=m=>m<60?m+' min':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')
const names={PROPOSED:'Awaiting approval',APPROVED:'Approved',PAUSED:'Power off',CLOSED:'Complete'}
const actions=['','Approve plan','Record A · 45 min','Power off','Restore power','Approve revision','Open farmer view','Record C · 30 min','Record D · 30 min','Start new run']
const labels=['','First turn','Now irrigating','Outage test','Awaiting restoration','Revised turn','Ready to confirm','Turn confirmed','Now irrigating','Window summary']
function Track({slots,run,baseline=false}){
  const intervals=[...slots,...run.outages.map(o=>({...o,field_id:'off'}))].sort((a,b)=>a.start_min-b.start_min)
  const tail=intervals.at(-1)?.end_min??(run.status==='PAUSED'?45:0)
  if(tail<180)intervals.push({start_min:tail,end_min:180,field_id:run.status==='PAUSED'?'wait':'idle'})
  const score=baseline?run.metrics.baseline:run.metrics.optimised
  return <div className="trackwrap">
    <div className="row tracktitle"><strong>{baseline?'First come':'Optimised'}</strong><span>{score.completed} fields · {score.points} pts</span></div>
    <div className="track">{intervals.map(s=>{
      const k=s.field_id, label={off:'Power off',wait:'Awaiting restoration',idle:'Idle'}[k]||'Field '+k
      const end=s.end_min??s.start_min
      if(!s.end_min)return null
      const done=run.fields.some(f=>f.id===k&&f.done_min===f.need_min)
      return <div key={k+s.start_min} className={'slot '+k} style={{width:100*(end-s.start_min)/180+'%'}} title={label+' '+time(s.start_min)+'–'+time(end)}>
        <b>{done&&(!baseline||k==='A')&&<Check size={15}/>}<span className="long">{label}</span><span className="short">{k.length===1?k:k==='off'?'Off':k==='wait'?'Paused':label}</span></b>
        <small>{end-s.start_min} min</small></div>
    })}</div>
    <div className="axis">{[0,45,90,135,180].map(t=><span key={t}>{time(t)}</span>)}</div>
  </div>
}

function Conditions({run}){
  const w=run.weather, paused=run.status==='PAUSED'
  return <aside className="card conditions">
    <div className="row"><h2>Night conditions</h2><span className="tag">{w.status}</span></div>
    <div className="weather"><CloudMoon size={38} strokeWidth={1.5}/><strong>{w.temp_c??'—'}°C</strong>
      <div><span><Droplet/>Dew point {w.dew_point_c??'—'}°C</span><span><Wind/>Wind {w.wind_kmh??'—'} km/h</span></div></div>
    <p className="source">{w.status==='DEMO'?'Simulated forecast':w.source} · {w.source_time? w.source_time.slice(11,16)+' IST':'No reading'}</p>
    <div className="row power"><strong>{paused?<ZapOff/>:<Zap/>}Power window</strong><b>{duration(180-run.at_min)} left</b></div>
    <div className="meter"><div style={{width:100*(180-run.at_min)/180+'%'}}/></div>
    <div className="row tiny"><span>20:00</span><span>{paused?'Interrupted':'23:00 IST'}</span></div>
  </aside>
}

function Fields({run,select}){
  return <section className="card fields"><div className="row"><h2>Field requests</h2><span className="sub">Arrival order</span></div>
    <div className="listrow head"><span>Field</span><span>Time</span><span>Due</span><span>Priority</span><span>Status</span><span/></div>
    {run.fields.map(f=>{
      const isDone=f.done_min===f.need_min
      const status=isDone?'Complete':run.status==='PAUSED'?'Paused':run.deferred.some(s=>s.field_id===f.id)?'Deferred':run.acknowledgements[f.id]?'Confirmed':run.status==='APPROVED'?'Approved':'Proposed'
      return <button className="listrow" key={f.id} onClick={()=>select(f.id)}>
        <b><i className={f.id}/>{'Field '+f.id}</b><span>{f.need_min} min</span><span>{time(f.due_min)}</span><span>{f.priority} {f.priority===1?'pt':'pts'}</span>
        <span className={'badge '+status}>{status}</span><ChevronRight size={17}/></button>
    })}</section>
}

function Farmer({run,field,select,act,busy,back}){
  const [lang,setLang]=useState('en'),[speaking,speak]=useState(false)
  const slot=run.slots.find(s=>s.field_id===field)
  const f=run.fields.find(f=>f.id===field)
  const done=f.done_min===f.need_min, ack=run.acknowledgements[field]
  const message=run.messages?.[field]?.[lang]||'Please refresh your plan.'
  const allowed=run.version===6&&field==='C'&&!ack
  const show=run.status==='APPROVED'&&slot&&!done
  useEffect(()=>{speak(false);return ()=>window.speechSynthesis?.cancel()},[message,lang])
  function play(){
    if(speaking){window.speechSynthesis.cancel();speak(false);return}
    const u=new SpeechSynthesisUtterance(message)
    u.lang=lang==='en'?'en-IN':'hi-IN'
    u.onend=u.onerror=()=>speak(false)
    speak(true);window.speechSynthesis.speak(u)
  }
  return <section className="card farmer">
    <div className="row"><h2><Sprout/> Farmer view</h2><button className="outline" onClick={()=>setLang(lang==='en'?'hi':'en')}><Languages/>{lang==='en'?'हिन्दी':'English'}</button></div>
    <div className="choices">{run.fields.map(f=><button key={f.id} aria-pressed={field===f.id} onClick={()=>select(f.id)}>{f.id}</button>)}</div>
    <div className="ticket">
      <div className="eyebrow">Field {field} · {f.need_min} minutes</div>
      <h1>{done?'Completed':run.status==='PAUSED'?'Power off':!slot?'Deferred':show?time(slot.start_min)+' – '+time(slot.end_min):'On standby'}</h1>
      <p lang={lang}>{message}</p>
      {run.deferred.find(d=>d.field_id===field)?.explanation}
      {show&&window.speechSynthesis&&<button className="audio" onClick={play}>{speaking?<Pause/>:<Volume2/>}{speaking?'Stop':'Listen'}</button>}
    </div>
    {allowed&&<button className="primary wide" onClick={act} disabled={busy}><Check/> {lang==='en'?'Confirm my turn':'समय की पुष्टि करें'}</button>}
    {ack&&<p className="ok"><CheckCircle2/> Receipt confirmed · {f.done_min} min recorded</p>}
    <p className="sub">{allowed?'Confirmation records receipt only. The operator records work separately.':'This guided replay requests confirmation from C after the revision.'}</p>
    <button className="back" onClick={back}><ArrowLeft/> Return to operator</button>
  </section>
}

function App(){
  const [run,setRun]=useState(client.initial),[busy,setBusy]=useState(true),[error,setError]=useState('')
  const [view,setView]=useState('operator'),[field,setField]=useState('C'),[settings,setSettings]=useState(false)
  const [compare,setCompare]=useState(false),[token,setToken]=useState('')
  const v=run.version, paused=run.status==='PAUSED'
  const title=['','Field A','Field A','Field A complete','Pump paused','Field C','Field C','Field C','Field D','3 fields complete'][v]
  const detail=['','20:00 – 20:45 IST  ·  45 minutes','Finish by 20:45 IST  ·  45 minutes','Simulate a power cut at 20:45 IST.','Resume at 21:30 after a 45-minute cut.','21:30 – 22:00 IST  ·  30 minutes','Ask C to confirm the revised 21:30 turn.','21:30 – 22:00 IST  ·  30 minutes','22:00 – 22:30 IST  ·  30 minutes','8 priority points  ·  30 minutes unused'][v]
  const submit=async fn=>{
    setBusy(true);setError('')
    try{let result=await fn();client.save(result);setRun(result);return true}
    catch(e){if(e.current){setRun(e.current);client.save(e.current)}setError(e.message);return false}
    finally{setBusy(false)}
  }
  useEffect(()=>{submit(client.read)},[])
  const select=id=>{setField(id);setView('farmer');window.scrollTo(0,0)}
  const restart=async()=>{if(await submit(client.start)){setCompare(false);setView('operator');setSettings(false);setToken('')}}
  const act=async()=>{
    if(v===9)return restart()
    if(v===6&&view==='operator')return select('C')
    await submit(()=>client.advance(run))
  }
  const mode=client.local?'Local API':run.run_id==='rp-demo'?'Guided replay':'AWS · Mumbai'
  return <>
    <header><div className="shell top">
      <div className="brand"><span><Droplet size={24} fill="currentColor"/></span>Raat Paani</div>
      <nav><button aria-pressed={view==='operator'} onClick={()=>setView('operator')}><LayoutDashboard/>Operator</button>
      <button aria-pressed={view==='farmer'} onClick={()=>select('C')}><Sprout/>Farmer</button></nav>
      <div className="tools"><span className="demo">Demo</span><button title="Refresh plan" aria-label="Refresh plan" disabled={busy} onClick={()=>submit(client.read)}><RefreshCw/></button>
      <button title="Run settings" aria-label="Run settings" onClick={()=>setSettings(true)}><Settings2/></button></div>
    </div></header>
    <main className="shell">
      <div className="row heading"><h1>{view==='operator'?'Pump schedule':'Your pump turn'}</h1>
      <div className="date"><CalendarDays/>17 Dec 2026 <span/> <Clock3/>{time(run.at_min)} IST</div></div>
      {error&&<p role="alert" className="notice"><TriangleAlert/>{error}</p>}
      {view==='operator'?<>
      <div className="overview">
        <section className="hero" style={{backgroundImage:'url(data:image/svg+xml;base64,'+night+')'}}>
         <div className="kicker"><span className="dot"/>{labels[v]}</div>
         <h1>{title}</h1><p>{detail}</p>
         <button className={'primary '+(v===3?'amber':'')} onClick={act} disabled={busy}>{v===3?<ZapOff/>:paused?<Zap/>:v===9?<RotateCcw/>:<CheckCircle2/>}{busy?'Loading…':actions[v]}<ArrowRight/></button>
        </section>
        <Conditions run={run}/>
      </div>
      <section className="card timeline">
        <div className="row"><div className="line"><h2>Pump timeline</h2><span className={'badge '+run.status}>{names[run.status]}</span></div>
        <button className="outline" aria-pressed={compare} onClick={()=>setCompare(!compare)}><ChartNoAxesColumn/>{compare?'Hide comparison':'Compare plans'}</button></div>
        <Track slots={run.slots} run={run}/>
        {compare&&<Track slots={run.baseline_slots} baseline run={run}/>}
        {run.deferred.length>0&&<div className="notice"><ClockAlert/><div><b>Field B waits. </b>{run.deferred[0].explanation}</div></div>}
        {paused&&<div className="notice"><ZapOff/>Awaiting restoration. Old turn instructions are cancelled.</div>}
        {compare&&<p className="source">Points are coordinator priorities for complete turns. Both plans use the same power window and confirmed work.</p>}
      </section>
      <Fields run={run} select={select}/>
      </>:<Farmer run={run} field={field} select={select} act={act} busy={busy} back={()=>setView('operator')}/>}
      <footer><span><Database/>{mode} · v{v}</span><span>Simulated outage · No pump control</span><button onClick={restart} disabled={busy}><RotateCcw/>New run</button></footer>
    </main>
    {settings&&<div className="shade"><section className="card dialog" role="dialog" aria-modal="true" aria-label="Run settings">
      <div className="row"><h2>Run settings</h2><button aria-label="Close" onClick={()=>{setSettings(false);setToken('')}}><X/></button></div>
      <p>{mode} · Version {v}</p>
      <p className="sub">The guided replay uses saved responses. A connected run saves every action through the API.</p>
      {run.run_id!=='rp-demo'&&<code>{run.run_id}</code>}
      {!client.local&&<form onSubmit={async e=>{e.preventDefault();client.setToken(token);setToken('');if(run.run_id==='rp-demo')await restart();else if(await submit(client.read))setSettings(false)}}>
        <label>Demo write token<input type="password" required autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/></label>
        <button className="primary wide" disabled={busy}>Connect to AWS</button></form>}
      {error&&<p role="alert">{error}</p>}
      <button className="back" disabled={busy} onClick={()=>{if(!client.local)client.setToken('');restart()}}><RotateCcw/> {client.local?'New local run':'Restart guided replay'}</button>
    </section></div>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
