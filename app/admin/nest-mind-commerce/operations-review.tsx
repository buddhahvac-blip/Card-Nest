'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {WORK_TYPES,type WorkKind} from '@/lib/nest-mind-operations';
import styles from './pilot.module.css';
type Task={task_id:string;kind:WorkKind;subject_id:string;status:string};
const endpoint='/api/admin/nest-mind-commerce/tasks';
export default function OperationsReview(){
 const [tasks,setTasks]=useState<Task[]>([]);
 const [paused,setPaused]=useState(true);
 const [connected,setConnected]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [kind,setKind]=useState<WorkKind>('supplier-quote');
 const [ref,setRef]=useState('');
 const [verified,setVerified]=useState(false);
 async function refresh(){
  const response=await fetch(endpoint,{cache:'no-store'});
  if(!response.ok)throw new Error('Persistent queue unavailable.');
  const data=await response.json();setTasks(data.tasks);setPaused(data.paused);setConnected(true);
 }
 useEffect(()=>{void refresh().catch(()=>setError('Persistent queue unavailable. No work is running.'));},[]);
 async function mutate(body:object){
  setBusy(true);setError('');
  try{const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!response.ok)throw new Error('Unable to save queue change.');
   await refresh();return true;
  }catch{setError('Unable to confirm queue change. Refresh before retrying.');setConnected(false);return false}
  finally{setBusy(false)}
 }
 async function add(event:FormEvent<HTMLFormElement>){event.preventDefault();if(await mutate({action:'add',kind,subjectId:ref.trim(),sourceVerified:verified})){setRef('');setVerified(false)}}
 return <section className={styles.review}><h2>Persistent operations review</h2>
 <p>{connected?'Connected to isolated task storage.':'Task storage not confirmed.'} Review only; automated execution is not enabled.</p>
 {error&&<p role="alert">{error}</p>}
 <button type="button" disabled={busy} onClick={()=>{setBusy(true);setError('');void refresh().catch(()=>{setConnected(false);setError('Queue unavailable.')}).finally(()=>setBusy(false))}}>Refresh queue</button>
 <form onSubmit={add}><fieldset disabled={!connected||busy}><div className={styles.fields}>
 <label>Work type<select value={kind} onChange={e=>setKind(e.target.value as WorkKind)}>{(Object.keys(WORK_TYPES) as WorkKind[]).map(k=><option key={k} value={k}>{WORK_TYPES[k].label}</option>)}</select></label>
 <label>Opaque internal reference<input required maxLength={100} value={ref} onChange={e=>setRef(e.target.value)}/></label></div>
 <label><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>Evidence checked by owner</label><button type="submit">Save review task</button></fieldset></form>
 <button type="button" disabled={!connected||busy} onClick={()=>void mutate({action:'pause',paused:!paused})}>{paused?'Resume review queue':'Pause review queue'}</button>
 <button type="button" disabled={!connected||busy||paused} onClick={()=>void mutate({action:'generate'})}>Generate agent tasks from current evidence</button>
 <p>{paused?'Paused':'Review enabled'} · {tasks.length} loaded tasks</p>
 <div className={styles.grid}>{tasks.map(t=><article key={t.task_id} className={styles.card}><h3>{WORK_TYPES[t.kind]?.label??t.kind}</h3><p>{t.subject_id}</p><p>{t.status}</p></article>)}</div>
 </section>
}
