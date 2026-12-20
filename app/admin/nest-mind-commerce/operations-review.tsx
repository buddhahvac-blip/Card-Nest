'use client';
import {useState,type FormEvent} from 'react';
import {WORK_TYPES,planOperations,type WorkKind,type WorkSignal} from '@/lib/nest-mind-operations';
import {COMMERCE_AGENTS} from '@/lib/nest-mind-commerce';
import styles from './pilot.module.css';

const kinds=Object.keys(WORK_TYPES) as WorkKind[];
const priorityLabels=['Urgent','High','Normal','Routine'];
const agentLabel=(id:string)=>COMMERCE_AGENTS.find(agent=>agent.id===id)?.name??id;

export default function OperationsReview(){
 const [signals,setSignals]=useState<WorkSignal[]>([]);
 const [now,setNow]=useState(()=>new Date().toISOString());
 const [kind,setKind]=useState<WorkKind>('supplier-quote');
 const [ref,setRef]=useState('');
 const [verified,setVerified]=useState(false);
 const [paused,setPaused]=useState(false);
 const [error,setError]=useState('');
 const plan=planOperations(signals,{now,paused});
 function addTask(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');
  try{
   const time=new Date().toISOString();
   const next=[...signals,{kind,subjectId:ref.trim(),observedAt:time,sourceVerified:verified}];
   planOperations(next,{now:time,paused});
   setNow(time);setSignals(next);setRef('');setVerified(false);
  }catch{setError('Use a short non-personal reference with only letters, numbers, hyphens or underscores. This review accepts up to 200 entries per session.')}
 }
 return <section className={styles.review} aria-labelledby="operation-review">
  <h2 id="operation-review">Operations review queue</h2>
  <p>Enter a confirmed business issue or opportunity. Nest Mind organizes the work by urgency and specialist, without performing the task.</p>
  <p><strong>Session only:</strong> this manual review is not saved to a database. The automated source feeds and job runner are disconnected.</p>
  <form onSubmit={addTask}><fieldset><div className={styles.fields}>
   <label>Work type<select value={kind} onChange={e=>setKind(e.target.value as WorkKind)}>{kinds.map(k=><option key={k} value={k}>{WORK_TYPES[k].label}</option>)}</select></label>
   <label>Internal reference (no customer details)<input required maxLength={100} pattern="[A-Za-z0-9_\\-]+" placeholder="e.g. QUOTE_01" value={ref} onChange={e=>setRef(e.target.value)}/></label>
  </div><label className={styles.check}><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>I checked the underlying evidence myself.</label>
  <button type="submit" disabled={signals.length>=200}>Add to review queue</button></fieldset></form>
  {error&&<p className={styles.error} role="alert">{error}</p>}
  <div aria-live="polite">
   <div className={styles.summaryGrid}>
    <article className={styles.card}><p>Unique review items</p><strong className={styles.largeMetric}>{plan.uniqueCount}</strong><p>{plan.duplicateCount} duplicates consolidated.</p></article>
    <article className={styles.card}><p>Queue status</p><strong>{paused?'Paused':'Manual review'}</strong><p>{plan.deferredCount} deferred.</p></article>
   </div>
   <button type="button" onClick={()=>setPaused(p=>!p)}>{paused?'Resume review plan':'Pause review plan'}</button>
   {plan.items.length===0?<p>{paused?'Review plan paused. No task is running.':'No work items to review yet.'}</p>:<div className={styles.grid}>{plan.items.map(item=><article key={item.kind+':'+item.subjectId} className={styles.card}><span className={styles.roleStatus}>{priorityLabels[item.priority]}</span><h3>{item.label}</h3><p>Reference: {item.subjectId}</p><p>Assigned to: {agentLabel(item.agent)}</p><p><strong>{item.status==='needs-evidence'?'Evidence needed':'Ready for owner review'}</strong></p></article>)}</div>}
  </div>
  {signals.length>0&&<button type="button" onClick={()=>{setSignals([]);setError('')}}>Clear session review plan</button>}
  <p>Guardian: no purchases, messages, price changes, or order updates can be executed here.</p>
 </section>
}
