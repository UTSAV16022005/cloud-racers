import {useState,useEffect} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Check,Copy,ArrowUpRight,Volume2,VolumeX,Clock,CloudOff,Languages,ShieldCheck,Radio,CheckCircle2,ChevronLeft,RefreshCw,Sprout,TriangleAlert,LockKeyhole} from 'lucide-react'
import {turnLink,remote,clock,length,local} from './client'

export function Invite({field}){
  const [copied,set]=useState(false)
  const url=turnLink(field)
  return <div className="invite">
    <div className="qr"><QRCodeSVG value={url} size={190} level="M" fgColor="#103734" title={'Private link for field '+field}/></div>
    <p>{local?'Local server link. Use a second tab on this computer.':'Scan on a second phone. This link follows revisions and outages.'}</p>
    <div className="buttons">
      <button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(url);set(true)}catch{set('manual')}}}>
        {copied===true?<Check/>:<Copy/>}{copied===true?'Copied':'Copy link'}</button>
      <a className="outline" href={url} target="_blank" rel="noreferrer">Open turn <ArrowUpRight/></a>
    </div>
    {copied==='manual'&&<input readOnly value={url} onFocus={e=>e.target.select()}/>}
    <small><LockKeyhole/> Anyone with this private link can view and confirm field {field} for the rest of this 24-hour session. Share only with that farmer.</small>
  </div>
}

export function Farmer({run,field,select,act,busy,error,refresh,invite,back}){
  const [hi,setHi]=useState(false),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false)
  const f=remote?run.field:run.fields.find(x=>x.id===field)
  const id=f.id
  const t=(a,b)=>hi?b:a
  const paused=run.status==='PAUSED',proposed=run.status==='PROPOSED',done=f.need_min===f.done_min
  const slot=remote?run.slot:run.slots.slice(run.history_count).find(s=>s.field_id===id&&s.end_min>run.at_min)
  const ack=remote?run.acknowledged:!!run.acknowledgements[id]
  const deferred=remote?run.deferred:run.deferred.some(d=>d.field_id===id)
  const usable=!error&&run.status==='APPROVED'&&slot&&!done
  const title=error?t('Check connection','कनेक्शन जाँचें'):done?t('Turn complete','सिंचाई पूरी हुई'):paused?t('Power is off','बिजली बंद है'):deferred?t('No turn tonight','आज बारी नहीं है'):proposed?t('Wait for approval','मंज़ूरी की प्रतीक्षा करें'):ack?t('Turn confirmed','समय की पुष्टि हुई'):t('Your turn is ready','आपकी बारी तय है')
  const msg=(remote?run.message:run.messages[id])[hi?'hi':'en']
  const feedback=error?t('Refresh to confirm the latest time.','सही समय जानने के लिए रीफ़्रेश करें।'):done?t('No further action needed.','कोई और कार्रवाई आवश्यक नहीं है।'):paused?t('The old time is cancelled. Check again when power returns.','पुराना समय रद्द है। बिजली आने के बाद दोबारा जाँचें।'):deferred?t('This window cannot fit the full turn. Contact the operator for the next window.','इस बार पूरा समय उपलब्ध नहीं है। अगली बारी के लिए संचालक से बात करें।'):proposed?t('Stay where you are until the operator approves a time.','संचालक की मंज़ूरी तक यहीं प्रतीक्षा करें।'):ack?t('Your operator has received your confirmation.','संचालक को आपकी पुष्टि मिल गई है।'):t('Please confirm that you received this time.','कृपया पुष्टि करें कि आपको यह समय मिला है।')
  useEffect(()=>{setPlaying(false);setFailed(false);return ()=>window.speechSynthesis?.cancel()},[msg,error])
  function listen(){
    const synth=window.speechSynthesis
    if(playing){synth.cancel();setPlaying(false);return}
    const u=new SpeechSynthesisUtterance(msg.replace('· v'+run.version,''))
    u.lang=hi?'hi-IN':'en-IN'
    if(hi&&!synth.getVoices().some(v=>v.lang.startsWith('hi'))){setFailed(true);return}
    u.onend=()=>setPlaying(false)
    u.onerror=e=>{setPlaying(false);if(!['canceled','interrupted'].includes(e.error))setFailed(true)}
    setPlaying(true);synth.speak(u)
  }
  return <div className="farmerWrap">
    <section className="card farmer" lang={hi?'hi':'en'}>
      <div className="row"><h2><Sprout/>{t('Field ','खेत ')}{id}</h2>
        <button className="outline" onClick={()=>setHi(!hi)}><Languages/>{hi?'English':'हिन्दी'}</button></div>
      {!remote&&<div className="choices">{run.fields.map(x=><button key={x.id} aria-pressed={x.id===field} onClick={()=>select(x.id)}>{x.id}</button>)}</div>}
      <div className={'pass '+(usable?'ready':'')} aria-live="polite">
        {error?<CloudOff/>:ack||done?<CheckCircle2/>:<Clock/>}
        <h1>{title}</h1>
        {usable&&<><strong>{clock(slot.start_min)} – {clock(slot.end_min)}</strong>
        <p>17 {t('December','दिसंबर')} · IST · {slot.end_min-slot.start_min} {t('minutes','मिनट')}</p></>}
        <p>{feedback}</p>
        {usable&&window.speechSynthesis&&<button className="audio" onClick={listen}>{playing?<VolumeX/>:<Volume2/>}{playing?t('Stop','रोकें'):t('Listen','सुनें')}</button>}
        {failed&&<p>{t('Voice unavailable on this device.','इस डिवाइस पर आवाज़ उपलब्ध नहीं है।')}</p>}
      </div>
      {usable&&!ack&&<button className="primary wide" disabled={busy} onClick={()=>act('ACK',{field_id:id},id)}><Check/>{t('Confirm my turn','समय की पुष्टि करें')}</button>}
      <p className="fine">{t('Confirmed work','दर्ज सिंचाई')} · {f.done_min} / {f.need_min} {t('min','मिनट')}<br/>{t('Acknowledging a time never adds pump minutes.','पुष्टि करने से सिंचाई का समय नहीं जुड़ता।')}</p>
      <div className="row"><span className="fine">{clock(run.at_min)} IST · v{run.version}</span><button onClick={refresh} disabled={busy}><RefreshCw/>{t('Refresh','रीफ़्रेश करें')}</button></div>
      {!remote&&<><button className="outline full" onClick={()=>invite(id)}><ShieldCheck/>Share private link</button><button className="back" onClick={back}><ChevronLeft/>Return to operator</button></>}
    </section>
    {remote&&<p className="fine">Private turn · Simulated clock · Checks for changes automatically</p>}
  </div>
}
