// Each run has one private operator credential and four independent invitation keys.
import scenario from '../../shared/scenario.json'
import normal from '../../shared/normal.json'
export const seed=scenario
export const sample={...normal,activity:[]}
export const local=['localhost','127.0.0.1'].includes(location.hostname)
export const service=local?'Local SQLite':'AWS Mumbai'
export const clock=m=>String(20+Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
export const length=m=>m<60?m+' min':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')
const name='rp-session-3'
const hash=location.hash.slice(1)
export const remote=hash.startsWith('turn=')
const invitation=remote?hash.slice(5).split('.'):null
let session=remote?{id:invitation[0],key:invitation[1]}:JSON.parse(localStorage.getItem(name)||'null')
export const hasSession=()=>!!session
export const turnLink=field=>location.origin+'/#turn='+session.id+'.'+session.keys[field]
let pending
async function call(path,body,key){
  const headers={}
  if(key)headers.Authorization='Bearer '+key
  if(body)headers['Content-Type']='application/json'
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),13000)
  try{
    const res=await fetch('/sessions'+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
      headers,redirect:'error',cache:'no-store',signal:controller.signal})
    if(res.status===429)throw Error('Too many requests. Wait a few seconds and retry.')
    if(res.status>=500)throw Error('Service temporarily unavailable. Check the saved state before continuing.')
    const data=await res.json()
    if(!res.ok){
      const e=new Error(data.current?'Plan changed on another device. Check the new schedule and try again.':data.error||'Could not load this turn.')
      e.current=data.current
      e.code=res.status
      throw e
    }
    return data
  }catch(e){
    if(e.name==='AbortError'||e instanceof TypeError)throw Error('Connection lost. Reconnect to check the latest plan.')
    throw e
  }finally{clearTimeout(timer)}
}
export async function create(input=seed){
  const {keys,...run}=await call('',input)
  session={id:run.run_id,keys}
  localStorage.setItem(name,JSON.stringify(session))
  pending=null
  return run
}
export function forget(){localStorage.removeItem(name);session=null;pending=null}
export const read=()=>session?call('/'+session.id,null,remote?session.key:session.keys.operator):Promise.resolve(sample)
export const options=()=>call('/'+session.id+'/options',null,session.keys.operator)
export async function send(run,type,changes={},field){
  const data={type,expected_version:run.version,at_min:run.at_min,...changes}
  const fingerprint=JSON.stringify([run.run_id,data])
  if(pending?.fingerprint!==fingerprint)pending={fingerprint,event:{...data,event_id:crypto.randomUUID()}}
  const key=remote?session.key:session.keys[field||'operator']
  const result=await call('/'+run.run_id+'/events',pending.event,key)
  pending=null
  return field&&!remote?read():result
}
