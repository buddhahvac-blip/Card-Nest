'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {SellerCommand,SellerDashboard as Dashboard} from '@/lib/live-sellers';
import styles from '../live.module.css';

export default function SellerDashboard(){
 const [view,setView]=useState<Dashboard|null>(null),[mode,setMode]=useState('loading'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[channelName,setChannel]=useState(''),[category,setCategory]=useState<'pokemon'|'one-piece'|'other-cards'|'collectibles'>('pokemon'),[adult,setAdult]=useState(false);
 const api='/api/live/sellers';
 useEffect(()=>{const c=new AbortController();fetch(api,{cache:'no-store',signal:c.signal}).then(async r=>{if(r.status===401){setMode('signin');return}const d=await r.json();if(!r.ok)throw Error(d.error||'Seller studio unavailable');if(!d.enabled){setMode('disabled');return}setView(d);setMode('ready')}).catch(()=>{if(!c.signal.aborted)setMode('error')});return()=>c.abort()},[]);
 async function request(command:SellerCommand){
  setBusy(true);setError('');
  try{const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');setView(d)}catch(e){setError(e instanceof Error?e.message:'Request failed')}finally{setBusy(false)}
 }
 if(mode==='loading')return <p role="status">Checking seller pilot access…</p>;
 if(mode==='disabled')return <section className={styles.stage}><h2>Independent seller applications are not open yet.</h2><p>We’re preparing a private pilot before welcoming streamers. No payments or public broadcasts are available.</p><Link href="/live">Return to Hatch Foil Live</Link></section>;
 if(mode==='signin')return <section className={styles.stage}><h2>Verified beta account required</h2><Link className={styles.primaryLink} href="/auth?next=live-sellers">Sign in to NestRune</Link></section>;
 if(!view)return <p role="alert">Seller studio unavailable. Reload to retry.</p>;
 return <div className={styles.workspace}>
  <section className={styles.stage}>
   {view.admin?<><h2>Platform host</h2><p>Manage your own rehearsals and review seller applications. Seller approval is for practice hosting only.</p><Link className={styles.primaryLink} href="/live/practice">Open practice studio</Link></>:view.profile?<><span className={styles.badge}>{view.profile.status.toUpperCase()}</span><h2 className={styles.roomTitle}>{view.profile.channel_name}</h2><p>{view.profile.status==='approved'?'Your independent practice channel is approved. Create a show or return to your running order.':view.profile.status==='pending'?'Your application is awaiting platform review.':'Your channel does not currently have hosting access.'}</p>{view.profile.status==='approved'&&<Link className={styles.primaryLink} href="/live/practice">Open my practice studio</Link>}</>:<>
    <h2>Apply for a seller channel</h2><p>Use your public brand name, not contact details. Participation is for adults in this private pilot.</p>
    <form className={styles.form} onSubmit={e=>{e.preventDefault();if(adult)void request({action:'apply',channelName,category,adultAttested:true})}}><label>Channel or shop name<input value={channelName} onChange={e=>setChannel(e.target.value)} minLength={3} maxLength={48} required/></label><label>Primary category<select value={category} onChange={e=>setCategory(e.target.value as typeof category)}><option value="pokemon">Pokémon</option><option value="one-piece">One Piece</option><option value="other-cards">Other trading cards</option><option value="collectibles">Collectibles</option></select></label><label className={styles.mic}><input type="checkbox" checked={adult} onChange={e=>setAdult(e.target.checked)} required/>I am 18 or older and understand this is practice only.</label><button disabled={!adult||busy}>Submit application</button></form>
   </>}
   {error&&<p role="alert" className={styles.warning}>{error}</p>}
   {(view.admin||view.profile?.status==='approved')&&<><Link className={styles.secondaryLink} href="/live/discover">Schedule and manage show listings</Link><h3 className={styles.roomTitle}>My practice shows</h3><ul className={styles.lots}>{view.rooms.map(r=><li key={r.id}><div><strong>{r.title}</strong><small>{r.status}</small></div><Link href={'/live/practice?room='+r.id}>Open</Link></li>)}</ul>{!view.rooms.length&&<p>No practice shows yet.</p>}</>}
  </section>
  <section className={styles.queue}>{view.admin?<><h2>Seller review</h2><p>Approval is only for independently hosted practice rooms, not financial or identity verification.</p><ul className={styles.lots}>{view.applications.map(a=><li key={a.user_id}><div><strong>{a.channel_name}</strong><small>{a.category} · {a.status}</small></div><div className={styles.actions}>{(a.status==='pending'||a.status==='suspended')&&<button disabled={busy} onClick={()=>request({action:'review',sellerId:a.user_id,decision:'approved'})}>Approve practice</button>}{a.status==='pending'&&<button disabled={busy} onClick={()=>request({action:'review',sellerId:a.user_id,decision:'declined'})}>Decline</button>}{a.status==='approved'&&<button disabled={busy} onClick={()=>request({action:'review',sellerId:a.user_id,decision:'suspended'})}>Suspend</button>}</div></li>)}</ul>{!view.applications.length&&<p>No seller applications.</p>}</>:<><h2>Built for independent streamers</h2><p>One marketplace, many collector channels. Approved practice hosts can configure their own show, queue their own named products, and rehearse auctions with invited collectors.</p><p>Seller identity, inventory, shipping, checkout and payouts require separate launch approval before real sales.</p></>}</section>
 </div>
}
