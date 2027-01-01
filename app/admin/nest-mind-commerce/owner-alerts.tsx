'use client';
import {useState} from 'react';
import styles from './pilot.module.css';
import {categories,details,keys,organize,type Bucket,type Filter,type OwnerAlert} from './alert-organization';
type Device={device_id:string;created_at:string;revoked_at:string|null};
const sections:{key:Bucket;title:string;description:string;collapsed?:boolean}[]=[
 {key:'action',title:'Needs attention',description:'Customer inquiries and important recommendations first.'},
 {key:'review',title:'Review when ready',description:'Recommendations and decisions that are not urgent.'},
 {key:'routine',title:'Routine updates',description:'For your information. These do not add to the action badge.',collapsed:true},
 {key:'reviewed',title:'Reviewed',description:'Seen by you, not necessarily completed.',collapsed:true},
];
export default function OwnerAlerts(){
 const [alerts,setAlerts]=useState<OwnerAlert[]>([]),[devices,setDevices]=useState<Device[]>([]),[status,setStatus]=useState('Load the private owner inbox.'),[code,setCode]=useState(''),[busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false),[filter,setFilter]=useState<Filter>('all');
 const all=organize(alerts),visible=organize(alerts,filter).buckets;
 async function refresh(){const r=await fetch('/api/admin/nest-mind-commerce/alerts',{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error??'Unable to load alerts');setAlerts(d.alerts);setDevices(d.devices);setLoaded(true);setStatus(d.alerts.length?'Inbox updated.':'No alerts yet.')}
 async function action(kind:'pair'|'read'|'revoke'|'refresh',id?:string){setBusy(true);try{if(kind==='refresh'){await refresh();return}const r=await fetch('/api/admin/nest-mind-commerce/alerts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(kind==='pair'?{kind}:kind==='read'?{kind,alertId:id}:{kind,deviceId:id})});const d=await r.json();if(!r.ok)throw Error(d.error??'Action not available');if(kind==='pair'){setCode(d.code);setStatus('Pairing code is valid for 10 minutes and one device.')}else await refresh()}catch(e){setStatus(e instanceof Error?e.message:'Unable to connect')}finally{setBusy(false)}}
 function card(a:OwnerAlert){
  const d=details(a);
  return <article key={a.alert_id} className={styles.alertCard} data-bucket={d.bucket}><p className={styles.alertMeta}>{d.label} · {d.status}</p><h4>{a.title}</h4><p className={styles.alertNext}><strong>Next step:</strong> {d.nextStep}</p><details className={styles.scanFold}><summary>Full alert details</summary><p>{a.summary}</p></details><small>{new Date(a.created_at).toLocaleString()}</small>{!a.reviewed_at&&<div className={styles.alertActions}>{d.key==='inquiry'&&<a href={d.href} target="_blank" rel="noopener noreferrer">{d.link}</a>}{(a.priority==='important'||a.priority==='review')&&d.key!=='test'&&<a href={'/admin/nest-mind-commerce?assistantAlert='+encodeURIComponent(a.alert_id)}>Ask Meridian about this</a>}<button type="button" disabled={busy} onClick={()=>action('read',a.alert_id)}>Mark reviewed</button></div>}</article>
 }
 return <section className={styles.card}>
  <h2>Owner alerts</h2><p>Recommendations stay in your private inbox. Important alerts can be delivered to the installed NestRune Owner app after you pair it.</p>
  <div className={styles.alertActions}><button type="button" onClick={()=>action('refresh')} disabled={busy}>Refresh owner alerts</button><button type="button" onClick={()=>action('pair')} disabled={busy}>Create one-time phone pairing code</button></div>
  <p role="status">{status}</p>
  {code&&<div><p>Copy this code, open NestRune Owner → Alerts, and paste it. Never share this code.</p><code style={{overflowWrap:'anywhere'}}>{code}</code><button type="button" onClick={()=>{navigator.clipboard.writeText(code).catch(()=>setStatus('Select the code and copy it manually.'))}}>Copy code</button></div>}
  {loaded&&<>
   <div className={styles.scanMetrics} aria-live="polite"><div><strong>{all.buckets.action.length}</strong><span>Need attention</span></div><div><strong>{all.buckets.review.length}</strong><span>Review when ready</span></div><div><strong>{all.buckets.routine.length}</strong><span>Routine updates</span></div></div>
   <p>Reviewing an alert does not approve a decision or complete its task. Showing up to 50 stored alerts, with unreviewed customer inquiries and recommendations first.</p>
   <label htmlFor="owner-alert-filter">Filter by category</label>
   <select id="owner-alert-filter" className={styles.alertFilter} value={filter} onChange={e=>setFilter(e.target.value as Filter)}>
    <option value="all">All categories ({all.counts.all})</option>
    {keys.filter(k=>all.counts[k]>0||k===filter).map(k=><option key={k} value={k}>{categories[k].label} ({all.counts[k]})</option>)}
   </select>
   {sections.map(s=>{const content=<><p>{s.description}</p>{visible[s.key].length?visible[s.key].map(card):<p>{s.key==='action'?'Nothing needs attention in this view.':'No items in this view.'}</p>}</>;const heading=s.title+' ('+visible[s.key].length+')';return s.collapsed?<details key={s.key} className={styles.alertGroup}><summary>{heading}</summary>{content}</details>:<div key={s.key} className={styles.alertGroup}><h3>{heading}</h3>{content}</div>})}
   <details className={styles.alertGroup}><summary>Paired devices ({devices.filter(d=>!d.revoked_at).length})</summary>{devices.filter(d=>!d.revoked_at).map(d=><div key={d.device_id}><span>Paired {new Date(d.created_at).toLocaleDateString()}</span> <button type="button" disabled={busy} onClick={()=>action('revoke',d.device_id)}>Revoke device</button></div>)}</details>
  </>}
 </section>
}
