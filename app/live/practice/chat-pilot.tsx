'use client';
import {useEffect,useRef,useState} from 'react';
import {chatPhrases,hostPhrases,viewerPhrases,type ChatView,type Phrase} from '@/lib/live-chat-view';
import type {ChatCommand} from '@/lib/live-chat';
import styles from '../live.module.css';

export default function ChatPilot({room}:{room:string}){
 const [view,setView]=useState<ChatView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(false),[notice,setNotice]=useState('');
 const pending=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   try{
    if(!pending.current){
     const res=await fetch('/api/live/chat?room='+encodeURIComponent(room),{cache:'no-store',signal:controller.signal});const d=await res.json();
     if(!res.ok)throw Error(d.error||'Interaction unavailable');
     if(!controller.signal.aborted){setView(d);setConnected(true)}
    }
   }catch{if(!controller.signal.aborted)setConnected(false)}
   finally{if(!controller.signal.aborted)timer=setTimeout(poll,4000)}
  }
  void poll();return()=>{controller.abort();clearTimeout(timer)}
 },[room]);
 async function send(cmd:ChatCommand){
  if(pending.current||!connected)return;
  pending.current=true;setBusy(true);setError('');setNotice('');
  try{
   const r=await fetch('/api/live/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)});const d=await r.json();if(!r.ok)throw Error(d.error||'Interaction unavailable');setView(d);
   if(cmd.action==='report')setNotice('Report sent to the host.');else if(cmd.action==='mute')setNotice('Collector muted for this room.');else if(cmd.action==='unmute')setNotice('Collector unmuted.');else if(cmd.action==='hide')setNotice('Message hidden from viewers.');
  }catch(e){setError(e instanceof Error?e.message:'Interaction failed')}
  finally{pending.current=false;setBusy(false)}
 }
 if(!view?.enabled)return null;
 const disabled=busy||!connected||view.ended;
 const phrases=view.host?hostPhrases:viewerPhrases;
 return <section className={styles.chatPanel} aria-labelledby="chat-title">
  <div className={styles.chatHeader}><div><span className={styles.kicker}>COLLECTOR LOUNGE</span><h2 id="chat-title">Show conversation</h2></div><span className={styles.badge}>{view.ended?'ENDED':!connected?'RECONNECTING':view.open?'OPEN':'PAUSED'}</span></div>
  <p className={styles.note}>Private practice · preset messages only. No names, links, private messages or personal details.</p>
  {view.host&&!view.ended&&<button disabled={disabled} onClick={()=>send({action:'setOpen',room,open:!view.open})}>{view.open?'Pause interaction':'Open interaction'}</button>}
  <ol className={styles.chatMessages} aria-label="Room messages">{view.messages.length?view.messages.map(m=><li key={m.id}><div><span className={styles.chatAlias}>{m.mine?'You':m.label}{m.hidden?' · Hidden':''}{view.host&&m.reports>0?' · '+m.reports+' reports':''}</span><p>{chatPhrases[m.phrase]}</p></div>{!view.host&&!m.mine&&<button disabled={disabled} className={styles.chatSmall} onClick={()=>send({action:'report',room,message:m.id})}>Report</button>}{view.host&&!m.mine&&<div className={styles.chatModeration}>{!m.hidden&&<button disabled={disabled} onClick={()=>send({action:'hide',room,message:m.id})}>Hide</button>}<button disabled={disabled} onClick={()=>send({action:'mute',room,message:m.id})}>Mute</button><button disabled={disabled} onClick={()=>send({action:'unmute',room,message:m.id})}>Unmute</button></div>}</li>):<li className={styles.note}>No messages yet.</li>}</ol>
  {view.muted?<p role="status">You are muted for this practice room.</p>:view.open&&<div className={styles.chatChoices} aria-label="Send a preset message">{Object.entries(phrases).map(([key,label])=><button key={key} disabled={disabled} onClick={()=>send({action:'send',room,phrase:key as Phrase})}>{label}</button>)}</div>}
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className={styles.warning}>{error}</p>}
 </section>
}
