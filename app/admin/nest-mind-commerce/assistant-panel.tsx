'use client';
import {useEffect,useRef,useState} from 'react';
import {assistantLabels,assistantIntents,classifyAssistantQuestion,type AssistantIntent} from '@/lib/meridian-owner-assistant';
import styles from './pilot.module.css';
type Alert={alert_id:string,category:string,priority:string,created_at:string};
type Suggestion=Alert & {intent:AssistantIntent;kind:'customer-inquiry'|'business-review'};
type Job={request_id:string,intent:AssistantIntent,status:string,created_at:string,completed_at:string|null,evidence:unknown,answer:string|null};
const endpoint='/api/admin/nest-mind-commerce/assistant';
export default function AssistantPanel({active}:{active:boolean}){
 const [suggestions,setSuggestions]=useState<Suggestion[]>([]);
 const [jobs,setJobs]=useState<Job[]>([]),[alerts,setAlerts]=useState<Alert[]>([]),[alertId,setAlertId]=useState(''),[question,setQuestion]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const shownSuggestions=alertId?[...suggestions].sort((a,b)=>Number(b.alert_id===alertId)-Number(a.alert_id===alertId)):suggestions;
 const pending=useRef<{key:string,id:string}|null>(null);
 async function refresh(){
  try{const r=await fetch(endpoint,{cache:'no-store'});if(!r.ok)throw Error();const body=await r.json();setJobs(body.jobs);setAlerts(body.alerts);setSuggestions(body.suggestions);setStatus('');}
  catch{setStatus('Assistant not connected. Check the private pilot and local computer.')}
 }
 useEffect(()=>{if(!active)return;const requested=new URLSearchParams(window.location.search).get('assistantAlert');if(requested&&/^[a-f0-9-]{36}$/i.test(requested))setAlertId(requested);void refresh();const timer=setInterval(()=>void refresh(),15000);return()=>clearInterval(timer)},[active]);
 async function submit(intent:AssistantIntent,relatedAlert=alertId,source:'manual'|'suggested'='manual'){
  if(busy)return;setBusy(true);setStatus('');
  const key=JSON.stringify({intent,relatedAlert,source});const id=pending.current?.key===key?pending.current.id:crypto.randomUUID();pending.current={key,id};
  try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:id,intent,alertId:relatedAlert||null,approved:true,source})});const b=await r.json();if(!r.ok)throw Error(b.error||'Could not queue task.');pending.current=null;setQuestion('');await refresh();setStatus('Task queued. Your local computer will retrieve it when connected.');}
  catch(e){setStatus(e instanceof Error?e.message:'Could not queue task.');}finally{setBusy(false)}
 }
 return <section className={styles.review}><h2>Ask Meridian · Local assistant</h2><p>Ask for a priority list, supplier readiness review or a draft plan. Your computer handles approved analysis. Nothing is emailed, purchased, or published here.</p>
 <h3>Suggested tasks · Awaiting your approval</h3><p>Meridian proposes bounded work first. Nothing is queued until you approve the exact task.</p>
 {suggestions.length===0?<p>No new suggested tasks.</p>:shownSuggestions.map(a=><article key={a.alert_id} className={styles.card}><h4>{a.alert_id===alertId?'Selected alert · ':''}{a.kind==='customer-inquiry'?'Customer inquiry':a.category} · {a.priority}</h4><small>{new Date(a.created_at).toLocaleString()}</small><p>{a.intent==='review-suppliers'?'Compare recorded supplier readiness and give a verification checklist. No vendor contact.':a.kind==='customer-inquiry'?'Prepare the next-step checklist for reviewing the inquiry and drafting a response. No customer contact; open the original ticket for details.':'Prepare a next-step checklist for this alert category using recorded aggregate evidence. No external action.'}</p><button type="button" disabled={busy} onClick={()=>void submit(a.intent,a.alert_id,'suggested')}>Approve and queue</button></article>)}
 <p>Completing an assistant task does not close or mark the original alert as handled.</p>
 <label>Related alert (optional)<select value={alertId} onChange={e=>setAlertId(e.target.value)}><option value="">All relevant business evidence</option>{alerts.map(a=><option key={a.alert_id} value={a.alert_id}>{a.priority} · {a.category} · {new Date(a.created_at).toLocaleDateString()}</option>)}</select></label>
 <form onSubmit={e=>{e.preventDefault();const intent=classifyAssistantQuestion(question);if(!intent){setStatus('Choose a supported analysis or draft. External actions require separate owner approval.');return}void submit(intent)}}><label>What would you like Meridian to work on?<input maxLength={400} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What needs attention today?" /></label><p>Please do not enter private customer information. Only the selected task type is saved.</p><button disabled={busy} type="submit">Approve and queue task</button></form>
 <div className={styles.actions}>{assistantIntents.map(intent=><button type="button" key={intent} disabled={busy} onClick={()=>void submit(intent)}>Approve: {assistantLabels[intent]}</button>)}</div>
 <p aria-live="polite">{status}</p><button type="button" onClick={()=>void refresh()}>Refresh task status</button>
 <h3>Tasks</h3>{jobs.length===0?<p>No task results yet.</p>:jobs.map(j=><article className={styles.card} key={j.request_id}><h4>{assistantLabels[j.intent]}</h4><p><strong>{j.status}</strong> · {new Date(j.created_at).toLocaleString()}</p>{j.answer&&<p style={{whiteSpace:'pre-wrap'}}>{j.answer}</p>}{j.status==='blocked'&&!j.answer&&<p>Not completed before the deadline. Try again once the computer is connected.</p>}{j.evidence!=null&&<details><summary>Evidence used (aggregate only)</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(j.evidence,null,2)}</pre></details>}</article>)}
 </section>
}
