'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {nextPracticeBid,type RoomView} from '@/lib/live-room-view';
import type {RoomCommand} from '@/lib/live-room';
import {priceCents} from '@/lib/live-rehearsal';
import {authReturnQuery,validPracticeRoom} from '@/lib/free-pack';
import styles from '../live.module.css';
import VideoPilot from './video-pilot';
import ChatPilot from './chat-pilot';

const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const api='/api/live/practice';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PracticeRoom(){
 const [room,setRoom]=useState(''),[join,setJoin]=useState(''),[view,setView]=useState<RoomView|null>(null);
 const [invitedRoom,setInvitedRoom]=useState('');
 const [access,setAccess]=useState<'loading'|'disabled'|'signin'|'ready'|'error'>('loading'),[canHost,setCanHost]=useState(false);
 const [title,setTitle]=useState('Hatch Foil Singles Night'),[name,setName]=useState(''),[kind,setKind]=useState<'fixed'|'auction'>('auction'),[price,setPrice]=useState('5.00'),[duration,setDuration]=useState(30);
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[connection,setConnection]=useState(''),[copyMessage,setCopyMessage]=useState('');
 const [now,setNow]=useState(0);const clock=useRef({server:0,received:0});
 const inFlight=useRef(false),currentRoom=useRef(''),latest=useRef(0);
 const latestBid=useRef<{room:string;lot:string;amountCents:number;requestKey:string}|null>(null);
 function accept(next:RoomView){
  if(next.id!==currentRoom.current||Date.parse(next.serverTime)<latest.current)return;
  latest.current=Date.parse(next.serverTime);clock.current={server:latest.current,received:performance.now()};setNow(latest.current);setView(next);
 }
 function choose(id:string){
  currentRoom.current=id;latest.current=0;latestBid.current=null;setView(null);setRoom(id);setConnection('');setError('');setCopyMessage('');
  const url=new URL(window.location.href);if(id)url.searchParams.set('room',id);else url.searchParams.delete('room');window.history.replaceState(null,'',url);
 }
 useEffect(()=>{
  const controller=new AbortController();
  const invite=new URLSearchParams(window.location.search).get('room');
  if(validPracticeRoom(invite))setInvitedRoom(invite);
  fetch(api,{signal:controller.signal,cache:'no-store'}).then(async r=>{
   if(r.status===401){setAccess('signin');return}
   if(!r.ok)throw Error('Practice service unavailable.');
   const d=await r.json();if(!d.enabled){setAccess('disabled');return}
   setCanHost(!!d.canHost);setAccess('ready');
   const id=new URLSearchParams(window.location.search).get('room');if(id&&uuid.test(id))choose(id);
  }).catch(e=>{if(e.name!=='AbortError')setAccess('error')});
  return()=>controller.abort()
 },[]);
 useEffect(()=>{
  if(!room||access!=='ready')return;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
  async function poll(){
   try{
    if(!inFlight.current){
     const r=await fetch(api+'?room='+encodeURIComponent(room),{cache:'no-store',signal:controller.signal});
     const d=await r.json();if(!r.ok||!d.enabled)throw Error(d.error||'Shared practice is unavailable.');
     if(!controller.signal.aborted){accept(d.view);setConnection('')}
    }
   }catch(e){if(!controller.signal.aborted)setConnection(e instanceof Error?e.message:'Could not refresh room. Reconnecting…')}
   finally{if(!controller.signal.aborted)timer=setTimeout(poll,3000)}
  }
  void poll();return()=>{controller.abort();clearTimeout(timer)}
 },[room,access]);
 useEffect(()=>{const timer=setInterval(()=>{if(clock.current.server)setNow(clock.current.server+performance.now()-clock.current.received)},200);return()=>clearInterval(timer)},[]);
 async function command(cmd:RoomCommand){
  if(inFlight.current)return false;
  inFlight.current=true;setPending(true);setError('');
  try{
   const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)});
   const d=await r.json();if(!r.ok||!d.enabled){if(r.status>=400&&r.status<500)latestBid.current=null;throw Error(d.error||'Practice request failed.')}
   if(cmd.action==='create')choose(d.view.id);
   accept(d.view);setConnection('');latestBid.current=null;return true
  }catch(e){setError(e instanceof Error?e.message:'Practice request failed.');return false}
  finally{inFlight.current=false;setPending(false)}
 }
 function placeBid(){
  if(!active||!view||next===null)return;
  const prior=latestBid.current;
  const request=prior&&prior.room===view.id&&prior.lot===active.id&&prior.amountCents===next?prior:{room:view.id,lot:active.id,amountCents:next,requestKey:crypto.randomUUID()};
  latestBid.current=request;void command({action:'bid',...request});
 }
 async function add(e:React.FormEvent){e.preventDefault();if(!view)return;const cents=priceCents(price);if(cents===null){setError('Use a practice price of at least $1.00.');return}if(await command({action:'add',room:view.id,name,kind,startCents:cents,duration}))setName('')}
 async function copy(){try{await navigator.clipboard.writeText(new URL('/live/practice?room='+view!.id,location.origin).href);setCopyMessage('Room invitation copied.')}catch{setCopyMessage('Copy the room link below. ')}}
 const active=view?.lots.find(l=>l.status==='active');
 const next=active?nextPracticeBid(active):null;
 const seconds=active?.ends_at?Math.max(0,Math.ceil((Date.parse(active.ends_at)-now)/1000)):0;
 if(access==='loading')return <p role="status">Checking shared practice availability…</p>;
 if(access==='disabled')return <section className={styles.stage}><h2>Shared rooms are not enabled yet.</h2><p>Use the local camera and running order rehearsal while the shared test environment is prepared.</p><Link href="/live/studio">Return to local rehearsal ↗</Link></section>;
 if(access==='signin')return <section className={styles.stage}><h2>Verified beta account required</h2><p>Sign in with a verified beta account. We’ll return you to your practice room or the invitation.</p><Link className={styles.primaryLink} href={'/auth'+authReturnQuery('live-practice',invitedRoom)}>Sign in ↗</Link></section>;
 if(access==='error')return <p role="alert">The practice service could not be reached. Reload to try again.</p>;
 if(!view)return <section className={styles.workspace}>
  <div className={styles.stage}><h2>Join a practice room</h2><form className={styles.form} onSubmit={e=>{e.preventDefault();if(uuid.test(join.trim()))choose(join.trim());else setError('Enter the room code from your invitation.')}}><label>Room code<input value={join} onChange={e=>setJoin(e.target.value)} maxLength={36} required placeholder="Invitation room code"/></label><button disabled={pending}>Join room</button></form>{room&&<p role="status">{connection||'Connecting to room…'}</p>}{error&&<p role="alert">{error}</p>}</div>
  {canHost&&<div className={styles.queue}><h2>Create a practice show</h2><form className={styles.form} onSubmit={e=>{e.preventDefault();void command({action:'create',title})}}><label>Show title<input value={title} onChange={e=>setTitle(e.target.value)} required minLength={2} maxLength={100}/></label><button disabled={pending}>Create shared rehearsal</button></form></div>}
 </section>;
 return <>
  <div className={styles.top}><span className={styles.badge}>{view.status==='rehearsing'?'PRACTICE IN PROGRESS':view.status==='ended'?'PRACTICE ENDED':'WAITING FOR HOST'}</span><button disabled={pending} onClick={()=>choose('')}>Leave room</button></div>
  <h2 className={styles.roomTitle}>{view.title}</h2>{view.channelName&&<p className={styles.kicker}>HOSTED BY {view.channelName}</p>}
  {view.isHost&&<section className={styles.invite}><strong>Invite verified beta testers</strong><label>Room code<input readOnly value={view.id}/></label><button onClick={copy}>Copy room invitation</button>{copyMessage&&<span role="status">{copyMessage}</span>}<p className={styles.note}>Anyone with this link and a verified beta account can join. Share only with your rehearsal testers.</p></section>}
  {connection&&<p className={styles.warning} role="status">Reconnecting · {connection}. Actions paused until refreshed.</p>}
  {error&&<p role="alert" className={styles.warning}>{error}</p>}
  <section className={styles.workspace}>
   <div className={styles.stage}>
    <div className={styles.showStage}>{view.status==='rehearsing'?<VideoPilot key={view.id} room={view.id} host={view.isHost}/>:<div className={styles.screen}><div className={styles.empty}><span className={styles.emblem}>◇</span><strong>{view.status==='ended'?'Show ended':'Waiting for the host'}</strong><small>Camera off</small></div></div>}</div>
    <div className={styles.feature}><span>ON THE HATCH FOIL TABLE · FEATURED LOT</span>
     {active?<><h2>{active.name}</h2><p>{active.kind==='auction'?'Timed auction rehearsal':'Fixed-price claim rehearsal'}</p><p className={styles.clock} aria-label="Approximate seconds remaining">{seconds}s</p><p>{active.high_cents===null?'Opening practice price':'Current practice bid'} · <strong>{money(active.high_cents??active.start_cents)}</strong></p>{active.yourHighBid&&<p>Your practice bid is currently leading.</p>}
     {!view.isHost&&next!==null&&<button disabled={pending||!!connection||seconds===0||view.status!=='rehearsing'} onClick={placeBid}>{active.kind==='fixed'?'Practice claim':'Practice bid'} · {money(next)}</button>}
     {view.isHost&&<button disabled={pending||!!connection} onClick={()=>command({action:'pass',room:view.id,lot:active.id})}>Pass lot (practice only)</button>}
     <p className={styles.note}>Server clock controls closing. Timer display is approximate. No orders or charges.</p></>:<p>No active lot. {view.status==='ended'?'This rehearsal is over.':'Waiting for the host.'}</p>}
    </div>
   </div>
   <div className={styles.roomSidebar}><ChatPilot key={view.id} room={view.id}/><div className={styles.queue}>
    <span>{view.isHost?'HOST CONTROLS':'SHOW RUNNING ORDER'}</span><h2>Practice lots</h2>
    {view.isHost&&view.status!=='ended'&&<>
     <div className={styles.actions}>{view.status==='scheduled'&&<button disabled={pending||!!connection} onClick={()=>command({action:'begin',room:view.id})}>Start practice show</button>}<button disabled={pending||!!connection} onClick={()=>command({action:'end',room:view.id})}>End practice show</button></div>
     <form className={styles.form} onSubmit={add}>
      <label>Specific physical item<input required value={name} onChange={e=>setName(e.target.value)} minLength={2} maxLength={100}/></label>
      <label>Format<select value={kind} onChange={e=>setKind(e.target.value==='fixed'?'fixed':'auction')}><option value="auction">Timed auction</option><option value="fixed">Fixed price</option></select></label>
      <label>Practice opening price<input required inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value)} maxLength={8}/></label>
      <label>Time limit<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[15,30,60,120,180].map(s=><option key={s} value={s}>{s} seconds</option>)}</select></label>
      <button disabled={pending||!!connection}>Queue practice lot</button>
     </form>
    </>}
    <ol className={styles.lots}>{view.lots.map(l=><li key={l.id}><div><strong>{l.name}</strong><small>{l.kind} · {money(l.high_cents??l.start_cents)} · {l.status}{l.yourHighBid&&(l.status==='complete'?' · Your practice result':l.status==='active'?' · Your bid leading':'')}</small></div>{view.isHost&&l.status==='queued'&&view.status==='rehearsing'&&<button disabled={pending||!!connection||!!active} onClick={()=>command({action:'feature',room:view.id,lot:l.id})}>Feature</button>}</li>)}</ol>
   </div></div>
  </section>
 </>
}
