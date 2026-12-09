'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {DiscoveryView,DiscoveryCommand,ShowListing} from '@/lib/live-discovery';
import styles from '../live.module.css';
const categories={'pokemon':'Pokémon','one-piece':'One Piece','other-cards':'Other trading cards','collectibles':'Collectibles'} as const;
type Category=keyof typeof categories;
export default function Discovery(){
 const [view,setView]=useState<DiscoveryView|null>(null),[state,setState]=useState('loading'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[savedOnly,setSavedOnly]=useState(false),[title,setTitle]=useState(''),[date,setDate]=useState(''),[category,setCategory]=useState<Category>('pokemon');
 const api='/api/live/discovery';
 useEffect(()=>{const c=new AbortController();fetch(api,{signal:c.signal,cache:'no-store'}).then(async r=>{if(r.status===401){setState('signin');return}const d=await r.json();if(!r.ok)throw Error(d.error);if(!d.enabled){setState('disabled');return}setView(d);setState('ready')}).catch(()=>{if(!c.signal.aborted)setState('error')});return()=>c.abort()},[]);
 async function command(cmd:DiscoveryCommand){if(busy)return;setBusy(true);setError('');try{const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)});const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');setView(d);if(cmd.action==='schedule'){setTitle('');setDate('')}}catch(e){setError(e instanceof Error?e.message:'Request failed')}finally{setBusy(false)}}
 if(state==='loading')return <p role="status">Loading directory…</p>;
 if(state==='disabled')return <section className={styles.stage}><h2>The discovery pilot is not open yet.</h2><p>We are preparing the schedule and independent seller channels.</p><Link href="/live">Back to Hatch Foil</Link></section>;
 if(state==='signin')return <section className={styles.stage}><h2>Sign in to the private beta</h2><Link className={styles.primaryLink} href="/auth?next=live-discover">Sign in</Link></section>;
 if(!view)return <p role="alert">Directory temporarily unavailable. Refresh to retry.</p>;
 const format=(s:ShowListing)=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(s.starts_at));
 const visible=view.shows.filter(s=>(filter==='all'||filter===s.category)&&(!savedOnly||s.saved)&&(s.title+' '+s.channel_name).toLowerCase().includes(query.trim().toLowerCase()));
 return <>
  <section className={styles.stage}><div className={styles.top}><h2>Upcoming practice shows</h2><button aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)}>{savedOnly?'Show all':'My saved shows'}</button></div>
   <div className={styles.form}><label>Search shows or sellers<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by channel or show title"/></label><label>Category<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All categories</option>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
   <div className={styles.discoveryGrid}>{visible.map(s=><article key={s.id}><span>{categories[s.category as Category]} · PRACTICE</span><h3>{s.title}</h3><p>Hosted by {s.channel_name}</p><p>{format(s)} (your local time)</p><button disabled={busy} aria-pressed={s.saved} onClick={()=>command({action:'bookmark',id:s.id,saved:!s.saved})}>{s.saved?'Remove bookmark':'Save show'}</button></article>)}</div>
   {!visible.length&&<p>No approved upcoming shows match your filters.</p>}<p className={styles.note}>Saving a show is a bookmark, not a reservation or notification. Private room invitations remain separate.</p>
  </section>
  {view.canSchedule&&<section className={styles.queue} style={{marginTop:18}}><h2>Schedule my show</h2><p>Submit a practice listing for platform review. Use a descriptive title without personal or contact details.</p><form className={styles.form} onSubmit={e=>{e.preventDefault();const t=new Date(date);if(Number.isNaN(t.getTime())){setError('Choose a valid time');return}void command({action:'schedule',title,category,startsAt:t.toISOString()})}}><label>Show title<input required minLength={3} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Start date and time (your device’s local timezone)<input required type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label><button disabled={busy}>Submit for review</button></form><h3>My listings</h3><ul className={styles.lots}>{view.mine.map(s=><li key={s.id}><div><strong>{s.title}</strong><small>{format(s)} · {s.status}</small></div>{['pending','approved'].includes(s.status)&&<button disabled={busy} onClick={()=>command({action:'cancel',id:s.id})}>Cancel listing</button>}</li>)}</ul></section>}
  {view.admin&&<section className={styles.queue} style={{marginTop:18}}><h2>Review upcoming listings</h2><ul className={styles.lots}>{view.pending.map(s=><li key={s.id}><div><strong>{s.title}</strong><small>{s.channel_name} · {format(s)}</small></div><button disabled={busy} onClick={()=>command({action:'review',id:s.id,decision:'approved'})}>Approve listing</button><button disabled={busy} onClick={()=>command({action:'review',id:s.id,decision:'declined'})}>Decline</button></li>)}</ul>{!view.pending.length&&<p>No pending listings.</p>}</section>}
  {error&&<p role="alert" className={styles.warning}>{error}</p>}
 </>
}
