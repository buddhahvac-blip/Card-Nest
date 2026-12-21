'use client';
import {useState} from 'react';
import styles from './pilot.module.css';
type Job={request_id:string;workflow:string;status:string;created_at:string;completed_at:string|null};
export default function AnalysisQueue(){
 const [jobs,setJobs]=useState<Job[]>([]);
 const [paused,setPaused]=useState(true);
 const [connected,setConnected]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 async function refresh(){
  const response=await fetch('/api/admin/nest-mind-commerce/jobs',{cache:'no-store'});
  if(!response.ok)throw Error('Queue not available');
  const data=await response.json();setJobs(data.jobs);setPaused(data.paused);setConnected(true);
 }
 async function act(run:boolean){
  if(busy)return;setBusy(true);setMessage('');
  try{
   if(run){
    const r=await fetch('/api/internal/nest-mind-execution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'run'})});
    if(!r.ok)throw Error('Run not confirmed');
    const data=await r.json();setMessage(`Selected ${data.selected}; completed ${data.completed}; invalid ${data.invalid}. Analysis only.`);
   }
   await refresh();
  }catch{setConnected(false);setMessage('Queue state or run result could not be confirmed. Refresh before retrying.')}
  finally{setBusy(false)}
 }
 return <section className={styles.review}><h2>Analysis job queue</h2>
 <p>{!connected?'Refresh to confirm status.':paused?'Paused — resume the review queue above, then refresh here.':'Enabled for owner-initiated analysis only.'} No purchase, messaging or store action is possible.</p>
 <button type="button" disabled={busy} onClick={()=>void act(false)}>Refresh analysis jobs</button>
 <button type="button" disabled={busy||!connected||paused} onClick={()=>void act(true)}>Run up to 10 pending analyses</button>
 <div aria-live="polite"><p>{message}</p>{connected&&<p>{jobs.length} most recent jobs · {jobs.filter(j=>j.status==='pending').length} shown pending</p>}</div>
 <div className={styles.grid}>{jobs.map(job=><article className={styles.card} key={job.request_id}><h3>{job.workflow}</h3><p>{job.status}</p><p>Request {job.request_id}</p></article>)}</div>
 </section>
}
