import {useState,useEffect} from 'react'
import {Check,ClockAlert,ChartNoAxesColumn,SlidersHorizontal,ArrowRight,Share2,Zap,ArrowDownToLine} from 'lucide-react'
import {clock,length,options} from './client'

const active=run=>run.slots.slice(run.history_count).find(s=>s.start_min<=run.at_min&&s.end_min>run.at_min)
export const current=active
export function Timeline({run,select}){
  const [expanded,toggle]=useState(true)
  const paused=run.status==='PAUSED'
  const delta=run.metrics.optimised.points-run.metrics.baseline.points
  const showCompare=run.outages.length>0
  const compare=showCompare?expanded:!expanded
  const changed=run.outages.length>0
  function bar(slots,first){
    const score=run.metrics[first?'baseline':'optimised']
    const events=[...slots,...run.outages.map(x=>({...x,field_id:x.end_min?'off':'wait',end_min:x.end_min||180}))].sort((a,b)=>a.start_min-b.start_min)
    const last=events.at(-1)?.end_min||0
    if(last<180)events.push({start_min:last,end_min:180,field_id:'idle'})
    return <div className="trackwrap">
      <div className="row tracktitle"><strong>{first?'First come':paused?'Confirmed work':changed?'Revised plan':'Optimised plan'}</strong><span>{score.completed} {score.completed===1?'field':'fields'} · {score.points} pts</span></div>
      <div className="track">{events.map(s=>{
        const k=s.field_id,label={off:'No power',wait:'Awaiting restoration',idle:'Idle'}[k]||'Field '+k
        const minutes=s.end_min-s.start_min
        const complete=s.end_min<=run.at_min&&k.length===1&&(!first||s.end_min<=run.outages.at(-1)?.start_min)
        const caption=label+' · '+clock(s.start_min)+'–'+clock(s.end_min)+' · '+minutes+' min'
        const Tag=k.length===1&&!first?'button':'div'
        return <Tag className={'slot '+k+(minutes<20?' narrow':'')+(minutes<11?' micro':'')} key={k+s.start_min} style={{width:(100*minutes/180)+'%'}} title={caption} aria-label={caption} onClick={Tag==='button'?()=>select(k):undefined}>
          <b>{complete&&<Check size={14}/>}<span className="long">{label}</span><span className="short">{k.length===1?k:k==='off'?'Off':k==='wait'?'Paused':label}</span></b>
          <small>{minutes}<span> min</span></small></Tag>
      })}</div>
      <div className="axis">{[0,45,90,135,180].map(t=><span key={t}>{clock(t)}</span>)}</div>
    </div>
  }
  return <section className="card timeline">
    <div className="row"><div className="line"><h2>Pump timeline</h2>{!paused&&compare&&<span className="badge Complete">+{delta} pts</span>}</div>
    {!paused&&<button className="outline" aria-pressed={compare} onClick={()=>toggle(!expanded)}><ChartNoAxesColumn/>{compare?'Hide comparison':'Compare plans'}</button>}</div>
    {bar(run.slots,false)}
    {!paused&&compare&&bar(run.baseline_slots,true)}
    {run.deferred.map(d=><div className="notice" key={d.field_id}><ClockAlert/><div><b>Field {d.field_id} waits. </b>{d.explanation}</div></div>)}
    {!paused&&compare&&<p className="source">Both plans use the same confirmed work. Points reflect coordinator priorities for complete turns.</p>}
  </section>
}

export function Outlook({run,delay,setDelay,restore,busy}){
  const [data,setData]=useState(null),[error,setError]=useState(false),[retry,setRetry]=useState(0)
  useEffect(()=>{let here=true;options().then(x=>{if(here&&x.version===run.version)setData(x.ranges)}).catch(()=>{if(here)setError(true)});return ()=>{here=false}},[retry,run.version])
  const restart=run.at_min+delay, max=180-run.at_min
  const choice=data?.find(x=>x.first<=restart&&x.until>=restart)
  const a=choice?.plans.optimised,b=choice?.plans.baseline
  const threshold=data?.find(row=>row.plans.optimised.points<data[0].plans.optimised.points)
  const until=a&&data.filter(x=>x.first>=choice.first&&x.plans.optimised.points===a.points).at(-1).until
  return <section className="card outlook">
    <div className="row"><h2><SlidersHorizontal/>When will power return?</h2><span className="tag">Preview</span></div>
    <div className="lab">
      <div><div className="row"><strong>{clock(restart)} IST</strong><span>{delay} min offline</span></div>
        <input aria-label="Outage minutes" type="range" min="1" max={max} value={delay} onChange={e=>setDelay(Number(e.target.value))}/>
        <div className="presets">{[15,45,75,90,max].filter((n,i,l)=>n<=max&&l.indexOf(n)===i).map(n=><button key={n} onClick={()=>setDelay(n)} aria-pressed={n===delay}>{n}m</button>)}</div>
      </div>
      <div className="results" aria-live="polite">{error?<button onClick={()=>{setError(false);setRetry(retry+1)}}>Retry calculation</button>:a?<><div className="row"><b>{a.order.length?'Next · '+a.order.join(' → '):'No full turns fit'}</b><span className="badge Complete">{a.points} vs {b.points} pts</span></div>
      <p>{a.order.length?'Restore by '+clock(until)+' to keep this score.':'Only confirmed work counts now.'} {a.completed} of 4 fields finish, versus {b.completed} in arrival order.</p></>:<p>Checking every restart minute…</p>}</div>
    </div>
    {threshold&&<div className="cutoff"><div><b>First cutoff · {clock(threshold.first-1)}</b><p>One minute later, the best score falls from {data[0].plans.optimised.points} to {threshold.plans.optimised.points}.</p></div>
      <div className="presets">{[threshold.first-1,threshold.first].map(t=><button key={t} aria-pressed={restart===t} onClick={()=>setDelay(t-run.at_min)}>{clock(t)}</button>)}</div>
    </div>}
    <button className="primary" disabled={busy} onClick={restore}><Zap/>Restore power at {clock(restart)}<ArrowRight/></button>
  </section>
}

export function Fields({run,select,invite,edit}){
  return <section className="card fields"><div className="row"><h2>Field requests</h2><button className="outline" onClick={edit}><SlidersHorizontal/>Edit requests</button></div>
    <div className="listrow head"><span>Field</span><span>Work</span><span>Due</span><span>Priority</span><span>Status</span><span>Farmer</span></div>
    {run.fields.map(f=>{
      const done=f.done_min===f.need_min
      const status=done?'Complete':run.status==='PAUSED'?'Paused':run.deferred.some(s=>s.field_id===f.id)?'Deferred':run.acknowledgements[f.id]?'Confirmed':run.status==='APPROVED'?'Approved':'Proposed'
      return <div className="listrow" key={f.id}>
        <button onClick={()=>select(f.id)}><i className={f.id}/>Field {f.id}</button><span>{f.done_min}/{f.need_min} min</span><span>{clock(f.due_min)}</span><span>{f.priority} pts</span>
        <span className={'badge '+status}>{status}</span><button aria-label={'Share field '+f.id} onClick={()=>invite(f.id)}><Share2/><span>Link</span></button></div>
    })}</section>
}

export function Editor({run,save,seed,busy}){
  const [fields,setFields]=useState(run.fields.map(f=>({...f,done_min:0})))
  function update(i,k,v){setFields(fields.map((f,j)=>j===i?{...f,[k]:Number(v)}:f))}
  return <form className="edit" onSubmit={e=>{e.preventDefault();save({...seed,fields})}}>
    <p>Set approved minutes and priority for the 20:00–23:00 window. Starting a new session replaces this browser’s current plan.</p>
    <div className="editrow"><span>Field</span><span>Minutes</span><span>Finish by</span><span>Points</span></div>
    {fields.map((f,i)=><div className="editrow" key={f.id}><b>{f.id}</b>
      <input aria-label={'Minutes '+f.id} type="number" min={5} max={f.due_min} required value={f.need_min||''} onChange={e=>update(i,'need_min',e.target.value)}/>
      <select aria-label={'Deadline '+f.id} value={f.due_min} onChange={e=>update(i,'due_min',e.target.value)}>{Array.from({length:36},(_,j)=>(j+1)*5).map(t=><option key={t} value={t}>{clock(t)}</option>)}</select>
      <select aria-label={'Priority '+f.id} value={f.priority} onChange={e=>update(i,'priority',e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></div>)}
    <button className="primary full" disabled={busy}>Create new plan <ArrowRight/></button>
    <button type="button" className="outline full" onClick={()=>setFields(seed.fields)}>Reset values</button>
  </form>
}

const labels={ACK:'Receipt confirmed',APPROVE:'Plan approved',POWER_ON:'Power restored',POWER_OFF:'Power off',PROGRESS:'Work recorded'}
export function Log({run}){
  const events=[{type:'CREATE',at_min:0},...run.activity]
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({...run,run_id:'redacted'},null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download='raat-paani-v'+run.version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)
  }
  return <section className="card history"><div className="row"><h2>Activity</h2><button className="outline" onClick={download}><ArrowDownToLine/>Export run</button></div>
    <p>Each update is saved once. The simulation clock advances only on confirmed work or restoration.</p>
    <p className="source">{run.expires_at?'Session …'+run.run_id.slice(-6)+' · Read and write access expires 24 hours after creation.':'Preview · Start a session to save changes.'}</p>
    {events.map((e,i)=><div className="log" key={i}><time>{clock(e.at_min)}</time><b>{labels[e.type]||'Plan proposed'}{e.field_id&&' · Field '+e.field_id}{e.done_min&&' · '+e.done_min+' min total'}</b><small>v{i+1}</small></div>).reverse()}
  </section>
}
