'use client';
import {useEffect,useRef,useState} from 'react';
import {featureLot,finishLot,priceCents,simulateBid,type RehearsalLot} from '@/lib/live-rehearsal';
import styles from './live.module.css';

const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export default function LiveRehearsal(){
 const [title,setTitle]=useState('Hatch Foil Singles Night');
 const [lots,setLots]=useState<RehearsalLot[]>([]);
 const [name,setName]=useState(''),[price,setPrice]=useState('5.00'),[kind,setKind]=useState<'auction'|'fixed'>('fixed'),[error,setError]=useState('');
 const [camera,setCamera]=useState(false),[cameraBusy,setCameraBusy]=useState(false),[cameraError,setCameraError]=useState('');
 const stream=useRef<MediaStream|null>(null),video=useRef<HTMLVideoElement|null>(null),mounted=useRef(false);
 const active=lots.find(l=>l.status==='featured');
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stream.current?.getTracks().forEach(t=>t.stop())}},[]);
 function stop(){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;setCamera(false)}
 async function startCamera(){
  setCameraBusy(true);setCameraError('');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera preview requires a supported secure browser.');
   const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!mounted.current){media.getTracks().forEach(t=>t.stop());return}
   stream.current=media;if(video.current)video.current.srcObject=media;setCamera(true);
  }catch{if(mounted.current)setCameraError('Camera unavailable. Check browser camera permission, or rehearse without video.')}
  finally{if(mounted.current)setCameraBusy(false)}
 }
 function add(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const cents=priceCents(price);
  if(!name.trim()||cents===null){setError('Enter an item name and a rehearsal price of at least $1.00.');return}
  if(lots.length>=100){setError('This rehearsal is limited to 100 items.');return}
  setLots(prev=>[...prev,{id:crypto.randomUUID(),name:name.trim(),kind,startCents:cents,bidCents:null,status:'queued'}]);setName('');setError('');
 }
 return <>
  <label className={styles.titleLabel}>Show title<input maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
  <section className={styles.workspace}>
   <div className={styles.stage}>
    <div className={styles.stageTop}><span>HOST MONITOR</span><span className={styles.badge}>LOCAL ONLY</span></div>
    <div className={styles.screen}><video ref={video} muted autoPlay playsInline aria-label="Local host camera preview" className={camera?styles.video:styles.hidden}/>{!camera&&<div className={styles.empty}><span className={styles.emblem}>◇</span><strong>{title||'Untitled show'}</strong><small>Camera is off · nothing is streaming</small></div>}</div>
    <div className={styles.actions}><button disabled={cameraBusy} onClick={camera?stop:startCamera}>{camera?'Turn off camera':cameraBusy?'Requesting permission…':'Preview camera locally'}</button><span>No microphone or recording.</span></div>
    {cameraError&&<p role="alert" className={styles.warning}>{cameraError}</p>}
    <div className={styles.feature}><span>FEATURED ITEM · REHEARSAL</span>{active?<><h2>{active.name}</h2><p>{active.kind==='auction'?(active.bidCents===null?'Opening price':'Simulated high bid'):'Rehearsal price'} · {money(active.bidCents??active.startCents)}</p><div className={styles.actions}>{active.kind==='auction'&&<button onClick={()=>setLots(prev=>simulateBid(prev,active.id))}>{active.bidCents===null?'Simulate opening bid':'Simulate +$1 bid'}</button>}<button disabled={active.kind==='auction'&&active.bidCents===null} onClick={()=>setLots(prev=>finishLot(prev,active.id))}>Complete rehearsal item</button><button onClick={()=>setLots(prev=>finishLot(prev,active.id,true))}>Pass item</button></div></>:<p>Choose a queued item to feature in the rehearsal.</p>}</div>
   </div>
   <div className={styles.queue}><span>SHOW RUNNING ORDER</span><h2>Prepare your lots</h2><form onSubmit={add} className={styles.form}><label>Exact physical item<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. graded card, exact edition"/></label><label>Sale format<select value={kind} onChange={e=>setKind(e.target.value==='auction'?'auction':'fixed')}><option value="fixed">Fixed price</option><option value="auction">Auction rehearsal</option></select></label><label>Rehearsal price (USD)<input required inputMode="decimal" maxLength={8} value={price} onChange={e=>setPrice(e.target.value)}/></label><button type="submit">Add to running order</button>{error&&<p role="alert" className={styles.warning}>{error}</p>}</form>
    <div className={styles.queueHeading}><strong>{lots.length} items</strong><span>{lots.filter(l=>l.status==='complete').length} rehearsed</span></div>
    {lots.length===0?<p className={styles.note}>No items queued. Add the specific card or product you intend to show.</p>:<ol className={styles.lots}>{lots.map(l=><li key={l.id}><div><strong>{l.name}</strong><small>{l.kind==='auction'?'Auction':'Fixed'} · {money(l.startCents)} · {l.status}</small></div>{l.status==='queued'&&<button disabled={!!active} onClick={()=>setLots(prev=>featureLot(prev,l.id))}>Feature</button>}{l.status==='queued'&&<button aria-label={'Remove '+l.name} onClick={()=>setLots(prev=>prev.filter(x=>x.id!==l.id))}>Remove</button>}</li>)}</ol>}
   </div>
  </section>
 </>
}
