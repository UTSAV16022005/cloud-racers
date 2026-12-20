import scenario from '../../shared/scenario.json'
import events from '../../shared/events.json'
import frames from '../../shared/replay.json'

export const local = ['localhost','127.0.0.1'].includes(location.hostname)
export const initial = frames[0]
export const eventFor = run => events[run.version-1]
export const storageKey = 'raat-paani-v2'
let retry
let credential = local ? 'local-demo' : ''
export const connected = () => Boolean(credential)
export const setToken = token => { credential = token.trim(); retry = null }

async function request(path, body) {
  const response = await fetch(path,body ? {
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+credential},
    body:JSON.stringify(body)
  } : {cache:'no-store'})
  const data = await response.json()
  if (response.status === 409) {
    retry = null
    const error = Error('This plan changed on another screen. Review the updated times before continuing.')
    error.current = data.current
    throw error
  }
  if (!response.ok) throw Error(response.status===401?'Check your demo write token.':data.error||'Request failed')
  return data
}

export async function start() {
  retry = null
  return credential ? request('/runs',scenario) : initial
}

export async function read() {
  const saved = localStorage.getItem(storageKey)
  if (!saved) return initial
  if (/^rp-[0-9a-f]{32}$/.test(saved)) return request('/runs/'+saved)
  return frames[Number(saved)-1] || initial
}

export function save(run) {
  localStorage.setItem(storageKey,run.run_id==='rp-demo'?String(run.version):run.run_id)
}

export async function advance(run) {
  if (!credential && run.run_id==='rp-demo') return frames[run.version]
  if (!credential) throw Error('Reconnect with the demo token to update this saved run.')
  if (run.run_id==='rp-demo') {
    if(run.version!==1) throw Error('Start a new saved run first.')
    run=await start()
    save(run)
  }
  const event=eventFor(run)
  if(!event) throw Error('No more actions in this scenario.')
  if(!retry || retry.id!==run.run_id || retry.body.expected_version!==run.version)
    retry={id:run.run_id,body:{...event,event_id:crypto.randomUUID()}}
  const state=await request('/runs/'+run.run_id+'/events',retry.body)
  retry=null
  return state
}
