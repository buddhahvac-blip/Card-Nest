'use client';
import {useEffect,useRef,useState} from 'react';
import {createPilotPeer,viewerOffer,hostAnswer} from '@/lib/live-video-browser';
import type {VideoCommand} from '@/lib/live-video';
import styles from '../live.module.css';

const api='/api/live/video';
type Signal={enabled:boolean;active:boolean;generation?:string;answer?:string|null;peers?:{id:string;offer:string;answered:boolean}[]};
type Session={generation:string;peer?:string};
async function request(room:string,cmd?:VideoCommand):Promise<Signal>{
 const r=await fetch(cmd?api:api+'?room='+encodeURIComponent(room),cmd?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd),cache:'no-store'}:{cache:'no-store'});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Video connection unavailable.');return d;
}
export default function VideoPilot({room,host}:{room:string;host:boolean}){
 const [status,setStatus]=useState<Signal|null>(null),[mode,setMode]=useState<'idle'|'host'|'viewer'>('idle'),[busy,setBusy]=useState(false),[mic,setMic]=useState(false),[playing,setPlaying]=useState(false),[count,setCount]=useState(0),[error,setError]=useState('');
 const video=useRef<HTMLVideoElement>(null),media=useRef<MediaStream|null>(null),peers=useRef(new Map<string,RTCPeerConnection>()),session=useRef<Session|null>(null),mounted=useRef(false),epoch=useRef(0),pending=useRef(false);
 const fail=useRef(new Set<string>());
 function cleanup(){
  epoch.current++;for(const p of peers.current.values())p.close();peers.current.clear();fail.current.clear();
  media.current?.getTracks().forEach(t=>t.stop());media.current=null;if(video.current)video.current.srcObject=null;
  const old=session.current;session.current=null;
  if(old)void request(room,host?{action:'stop',room,generation:old.generation}:{action:'leave',room,generation:old.generation,peer:old.peer!}).catch(()=>{});
  if(mounted.current){setMode('idle');setPlaying(false);setCount(0)}
 }
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;cleanup()}},[room,host]);
 useEffect(()=>{
  let dead=false,timer:ReturnType<typeof setTimeout>;
  async function poll(){
   const before=epoch.current;
   try{
    if(!pending.current){
     const s=session.current;
     if(!s){
      const d=await request(room);if(!dead&&before===epoch.current)setStatus(d);
     }else if(host){
      const d=await request(room,{action:'hostPoll',room,generation:s.generation});
      if(dead||before!==epoch.current)return;
      if(!d.active){cleanup();setError('The host session closed.');return}
      const active=new Set((d.peers||[]).map(p=>p.id));
      for(const [id,p] of peers.current)if(!active.has(id)){p.close();peers.current.delete(id)}
      for(const p of d.peers||[]){
       if(dead||before!==epoch.current)break;
       if(peers.current.has(p.id)||p.answered||fail.current.has(p.id))continue;
       const connection=createPilotPeer();peers.current.set(p.id,connection);
       // No viewer-originated media is used. The host only publishes its selected stream.
       connection.ontrack=e=>{e.track.stop()};
       try{
        const answer=await hostAnswer(connection,p.offer,media.current!);
        if(dead||before!==epoch.current){connection.close();break}
        const result=await request(room,{action:'answer',room,generation:s.generation,peer:p.id,sdp:answer});
        if(!result.active)throw Error('Session stopped');
       }catch{connection.close();peers.current.delete(p.id);fail.current.add(p.id)}
      }
      setCount([...peers.current.values()].filter(p=>p.connectionState==='connected').length);
     }else{
      const d=await request(room,{action:'viewerPoll',room,generation:s.generation,peer:s.peer!});
      if(dead||before!==epoch.current)return;
      if(!d.active){cleanup();setError('The private video feed ended.');return}
      const p=peers.current.get(s.peer!);
      if(d.answer&&p&&!p.currentRemoteDescription)await p.setRemoteDescription({type:'answer',sdp:d.answer});
      if(p&&['failed','closed'].includes(p.connectionState)){cleanup();setError('Direct video connection failed. Try devices on the same local network.')}
     }
    }
   }catch(e){if(!dead&&before===epoch.current){cleanup();setError(e instanceof Error?e.message:'Video disconnected. Try again.');setStatus(null)}}
   finally{if(!dead)timer=setTimeout(poll,2500)}
  }
  void poll();return()=>{dead=true;clearTimeout(timer)}
 },[room,host]);
 async function start(){
  if(pending.current)return;pending.current=true;setBusy(true);setError('');const attempt=++epoch.current;
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof RTCPeerConnection==='undefined')throw Error('Use a supported browser over HTTPS.');
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:1280},frameRate:{ideal:24,max:30}},audio:mic});
   if(!mounted.current||attempt!==epoch.current){stream.getTracks().forEach(t=>t.stop());return}
   media.current=stream;for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(media.current===stream){cleanup();setError('A camera or microphone track ended.')}} ,{once:true});
   const d=await request(room,{action:'start',room});
   if(!d.active||!d.generation)throw Error('Video session could not start.');
   if(!mounted.current||attempt!==epoch.current){void request(room,{action:'stop',room,generation:d.generation}).catch(()=>{});return}
   session.current={generation:d.generation};if(video.current){video.current.srcObject=stream;void video.current.play().catch(()=>{})}setMode('host');setStatus(d)
  }catch(e){cleanup();if(mounted.current)setError(e instanceof Error?e.message:'Camera permission was not granted.')}
  finally{pending.current=false;if(mounted.current)setBusy(false)}
 }
 async function watch(){
  if(pending.current||!status?.generation)return;
  pending.current=true;setBusy(true);setError('');const attempt=++epoch.current;const generation=status.generation,peer=crypto.randomUUID();
  try{
   const p=createPilotPeer();peers.current.set(peer,p);
   p.ontrack=e=>{if(attempt===epoch.current&&video.current){const stream=e.streams[0];if(stream)video.current.srcObject=stream;void video.current.play().catch(()=>{})}};
   const sdp=await viewerOffer(p);
   if(!mounted.current||attempt!==epoch.current){p.close();return}
   const d=await request(room,{action:'offer',room,generation,peer,sdp});
   if(!d.active)throw Error('The host closed the feed.');
   if(!mounted.current||attempt!==epoch.current){void request(room,{action:'leave',room,generation,peer}).catch(()=>{});return}
   session.current={generation,peer};setMode('viewer')
  }catch(e){cleanup();if(mounted.current)setError(e instanceof Error?e.message:'Unable to connect.')}
  finally{pending.current=false;if(mounted.current)setBusy(false)}
 }
 return <section className={styles.videoPilot} aria-label="Private video pilot">
  <div className={styles.stageTop}><span>HATCH FOIL CAMERA</span><span className={styles.badge}>{mode==='host'?'CAMERA SHARING':playing?'PRIVATE VIDEO':mode==='viewer'?'CONNECTING':'CAMERA OFF'}</span></div>
  <div className={styles.portraitScreen}>
   <video ref={video} autoPlay playsInline muted={host} controls={!host} className={mode==='idle'?styles.hidden:styles.video} aria-label={host?'Host camera monitor':'Hatch Foil private video'} onPlaying={()=>setPlaying(true)} onWaiting={()=>setPlaying(false)} onPause={()=>setPlaying(false)}/>
   {mode==='idle'&&<div className={styles.empty}><span className={styles.emblem}>◇</span><strong>{status?.active&&!host?'Host is ready':'The Hatchery'}</strong><small>{status?.enabled?'Private local-network pilot · no public broadcast':'Video pilot unavailable'}</small></div>}
  </div>
  {status===null&&<p className={styles.note}>Checking private video…</p>}
  {status?.enabled&&<div className={styles.actions}>
   {host&&mode==='idle'&&<><label className={styles.mic}><input type="checkbox" checked={mic} disabled={busy} onChange={e=>setMic(e.target.checked)}/> Include microphone audio</label><button disabled={busy||status.active} onClick={start}>{busy?'Preparing camera…':'Start private camera'}</button></>}
   {!host&&mode==='idle'&&<button disabled={busy||!status.active} onClick={watch}>{busy?'Connecting…':'Watch private feed'}</button>}
   {mode!=='idle'&&<button onClick={()=>{cleanup();setStatus(null)}}>{host?'Stop camera and audio':'Disconnect video'}</button>}
   {host&&mode==='host'&&<span>{count} connected video {count===1?'viewer':'viewers'} · maximum 3</span>}
   {mode==='viewer'&&!playing&&<span>Connecting or buffering. Press play if needed.</span>}
  </div>}
  {error&&<p className={styles.warning} role="alert">{error}</p>}
  <p className={styles.note}>Camera sharing is for trusted, verified room members only. Direct peer connections can disclose network information to your peer. No recording or checkout. Use the same local network for this pilot; internet-wide streaming requires relay or managed infrastructure.</p>
  {host&&mode==='idle'&&status?.active&&<p className={styles.note}>Another host device is sharing. Stop there or wait up to 30 seconds after disconnection.</p>}
 </section>
}
