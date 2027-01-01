'use client';
import {useEffect,useRef,useState} from 'react';
import {assistantLabels,assistantIntents,classifyAssistantQuestion,assistantEvidence,type AssistantIntent} from '@/lib/meridian-owner-assistant';
import {groupSuggestions,planPriority,supplierPlan,type Suggestion,type Destination} from '@/lib/meridian-assistant-plan';
import styles from './pilot.module.css';
import ProblemSolver from './problem-solver';
import {priorityTaskPresentation} from '@/lib/meridian-assistant-task-status';
import {priorityBreakdown,taskBreakdown,suggestionBreakdown} from '@/lib/meridian-assistant-breakdown';
import AssistantBreakdown from './assistant-breakdown';
import SupplierReadinessList from './supplier-readiness-list';
type Alert={alert_id:string,category:string,priority:string,created_at:string};
type Job={request_id:string,intent:AssistantIntent,alert_id:string|null,source:string,status:string,created_at:string,completed_at:string|null,evidence:unknown,answer:string|null};
const endpoint='/api/admin/nest-mind-commerce/assistant';
export default function AssistantPanel({active,onNavigate}:{active:boolean;onNavigate:(section:Exclude<Destination,'support'>)=>void}){
 const [suggestions,setSuggestions]=useState<Suggestion[]>([]);
 const [jobs,setJobs]=useState<Job[]>([]),[alerts,setAlerts]=useState<Alert[]>([]),[alertId,setAlertId]=useState(''),[question,setQuestion]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const [chosenSupplier,setChosenSupplier]=useState('');
 const supplierPending=jobs.some(j=>j.intent==='review-suppliers'&&['queued','running'].includes(j.status));
 const supplierSnapshot=jobs.filter(j=>j.intent==='review-suppliers'&&j.status==='completed').map(j=>assistantEvidence.safeParse(j.evidence)).filter(x=>x.success).map(x=>Date.parse(x.data.capturedAt)).reduce((a,b)=>Math.max(a,b),0);
 const groups=groupSuggestions(suggestions).sort((a,b)=>Number(b.items.some(x=>x.alert_id===alertId))-Number(a.items.some(x=>x.alert_id===alertId)));
 const pending=useRef<{key:string,id:string}|null>(null);
 async function refresh(){
  try{const r=await fetch(endpoint,{cache:'no-store'});if(!r.ok)throw Error();const body=await r.json();setJobs(body.jobs);setAlerts(body.alerts);setSuggestions(body.suggestions);setLoaded(true);}
  catch{setStatus('Assistant not connected. Check the private pilot and local computer.')}
 }
 useEffect(()=>{if(!active)return;const requested=new URLSearchParams(window.location.search).get('assistantAlert');if(requested&&/^[a-f0-9-]{36}$/i.test(requested))setAlertId(requested);void refresh();const timer=setInterval(()=>void refresh(),15000);return()=>clearInterval(timer)},[active]);
 async function submit(intent:AssistantIntent,relatedAlert=alertId,source:'manual'|'suggested'='manual'){
  if(busy)return;setBusy(true);setStatus('');
  const key=JSON.stringify({intent,relatedAlert,source});const id=pending.current?.key===key?pending.current.id:crypto.randomUUID();pending.current={key,id};
  try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:id,intent,alertId:relatedAlert||null,approved:true,source})});const b=await r.json();if(!r.ok)throw Error(b.error||'Could not queue task.');pending.current=null;setQuestion('');await refresh();setStatus('Approval saved. Task status appears above or in Task history.');}
  catch(e){setStatus(e instanceof Error?e.message:'Could not queue task.');}finally{setBusy(false)}
 }
 function destination(dest:Destination,label:string){return dest==='support'?<a className={styles.assistantLink} href="https://nestrune.app/#Support%20Inbox" target="_blank" rel="noopener noreferrer">{label}</a>:<button className={styles.assistantLink} type="button" onClick={()=>onNavigate(dest)}>{label}</button>}
 const priorityStatus=priorityTaskPresentation(jobs,busy);
 const latest=jobs.find(j=>j.status==='completed'&&j.intent==='prioritize-alerts');
 const latestEvidence=assistantEvidence.safeParse(latest?.evidence);
 const priority=latestEvidence.success?planPriority(latestEvidence.data):null;
 const unplanned=groups.filter(g=>!priority?.some(i=>i.category===g.category));
 function approval(g:ReturnType<typeof groupSuggestions>[number]){
  const items=[...g.items].sort((a,b)=>Number(b.alert_id===alertId)-Number(a.alert_id===alertId));
  const rep=items.find(i=>Date.parse(i.created_at)>supplierSnapshot)??items[0];
  const supplierCovered=g.category==='supplier'&&supplierSnapshot>0&&items.every(i=>Date.parse(i.created_at)<=supplierSnapshot);
  return g.category==='supplier'?<>
   <details><summary>See {items.length} related alerts</summary><ul>{items.map(i=><li key={i.alert_id}>{i.title||'Supplier recommendation'} · {i.priority}</li>)}</ul></details>
   <button className={styles.approveButton} data-task-state={supplierPending?'queued':supplierCovered?'completed':'ready'} type="button" disabled={busy||supplierPending||supplierCovered} onClick={()=>void submit('review-suppliers',rep.alert_id,'suggested')}>{supplierPending?'Supplier review queued':supplierCovered?'Supplier analysis completed':'Approve one supplier review'}</button>
   {supplierCovered&&<p>Analysis covers the recorded snapshot; alerts stay open for actual follow-up.</p>}</>:items.map(i=><div className={styles.assistantIndividual} key={i.alert_id}><p>{i.title||'Private recommendation'} · {i.priority}</p><button className={styles.approveButton} type="button" disabled={busy} onClick={()=>void submit(i.intent,i.alert_id,'suggested')}>Approve next-step draft</button></div>);
 }
 return <section className={styles.review}>
  <h2>Ask Meridian</h2><p>Start with today’s priorities. Open only the details you need.</p>
  <div className={styles.assistantHeader}><h3>Today's action plan</h3><button className={styles.approvalStatusButton} data-task-state={priorityStatus.state} type="button" disabled={priorityStatus.disabled} onClick={()=>void submit('prioritize-alerts','')}>{priorityStatus.label}</button></div><p className={styles.approvalStatusMessage} data-task-state={priorityStatus.state} role="status" aria-live="polite">{priorityStatus.message}</p>
  {priority!==null?<><div className={styles.scanMetrics} aria-label="Saved plan and current task overview"><div><strong>{priority.reduce((sum,i)=>sum+i.count,0)}</strong><span>Alerts in saved plan</span></div><div><strong>{priority.length}</strong><span>Priority areas</span></div><div><strong>{jobs.filter(j=>['queued','running'].includes(j.status)).length}</strong><span>Tasks in progress or queued</span></div></div><p>Based on the saved evidence from {new Date(latestEvidence.success?latestEvidence.data.capturedAt:'').toLocaleString()}. This is a snapshot, not a record of completed business work.</p><div className={styles.assistantStack}>{priority.length?priority.map(i=><article className={styles.assistantPriority} data-priority={i.level==='Do first'?'urgent':'review'} key={i.category}><span className={styles.statusChip} data-state={i.level==='Do first'?'urgent':'hold'}>{i.level}</span><h3>{i.title} <small>({i.count} {i.count===1?'alert':'alerts'})</small></h3><p>{i.action}</p>{groups.find(g=>g.category===i.category)&&approval(groups.find(g=>g.category===i.category)!)}{destination(i.destination,i.link)}{i.category==='supplier'&&<SupplierReadinessList active={active} compact onInvestigate={setChosenSupplier}/>} {i.checks.length>0&&<details className={styles.scanFold}><summary>Action checklist</summary><ul>{i.checks.map(c=><li key={c}>{c}</li>)}</ul></details>}{latestEvidence.success&&<AssistantBreakdown data={priorityBreakdown(i,latestEvidence.data.capturedAt)}/>}</article>):<p>No outstanding business alerts were recorded in this snapshot.</p>}</div></>:<p>No completed priority plan yet. Approve the analysis above to get one.</p>}
  {(!loaded||unplanned.length>0||priority===null)&&<><div className={styles.assistantHeader}><h3>{priority===null?'Suggested tasks':'New suggestions outside the saved plan'}</h3><span>Approve only what you want done.</span></div>
  {!loaded?<p>Loading recommendations…</p>:unplanned.length===0?<p>No new suggested tasks.</p>:<div className={styles.assistantStack}>{unplanned.map(g=><article key={g.category} className={styles.assistantPriority} data-priority="review"><h3>{g.title} <small>({g.items.length} {g.items.length===1?'alert':'alerts'})</small></h3><p>{g.action}</p>{g.category==='supplier'&&<SupplierReadinessList active={active} compact onInvestigate={setChosenSupplier}/>}{approval(g)}<AssistantBreakdown data={suggestionBreakdown(g)}/>{destination(g.destination,g.link)}</article>)}</div>}</>}
  <ProblemSolver active={active} chosenSupplier={chosenSupplier} onClearSupplier={()=>setChosenSupplier('')}/>
  <p className={styles.scanNote}>Private analysis only. Approval does not send messages, make purchases, change public pages, or close alerts.</p>
  <details className={styles.assistantFold}><summary>Ask another question</summary><label>Related alert (optional)<select value={alertId} onChange={e=>setAlertId(e.target.value)}><option value="">All relevant business evidence</option>{alerts.map(a=><option key={a.alert_id} value={a.alert_id}>{a.priority} · {a.category} · {new Date(a.created_at).toLocaleDateString()}</option>)}</select></label>
   <form onSubmit={e=>{e.preventDefault();const intent=classifyAssistantQuestion(question);if(!intent){setStatus('Choose a supported analysis or draft. External actions require separate owner approval.');return}void submit(intent)}}><label>What would you like Meridian to work on?<input maxLength={400} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Which supplier is ready?" /></label><p>Do not enter private customer information. Only the selected task type is saved.</p><button className={styles.approveButton} disabled={busy} type="submit">Approve and queue task</button></form>
   <div className={styles.buttonRow}>{assistantIntents.filter(i=>i!=='prioritize-alerts').map(intent=><button className={styles.approveButton} type="button" key={intent} disabled={busy} onClick={()=>void submit(intent)}>Approve: {assistantLabels[intent]}</button>)}</div>
  </details>
  <p aria-live="polite">{status}</p><button type="button" onClick={()=>void refresh()}>Refresh task status</button>
  {jobs.some(j=>['queued','running'].includes(j.status))&&<p role="status">{jobs.filter(j=>['queued','running'].includes(j.status)).length} task(s) queued or running. Open task history for details.</p>}
  <details className={styles.assistantFold}><summary>Task history ({jobs.length})</summary>{jobs.length===0?<p>No task results yet.</p>:<div className={styles.assistantStack}>{jobs.map(j=>{
   const ev=assistantEvidence.safeParse(j.evidence),breakdown=j.status==='completed'?taskBreakdown(j.intent,j.evidence):null;
   return <article className={styles.card} key={j.request_id}><h3>{assistantLabels[j.intent]}</h3><p><span className={styles.statusChip} data-state={j.status}>{j.status}</span> · {new Date(j.created_at).toLocaleString()}</p>
    {j.status==='completed'&&j.intent==='prioritize-alerts'&&ev.success?<p>{j.request_id===latest?.request_id?'Shown in today’s action plan above.':planPriority(ev.data).map(i=>i.title+' ('+i.count+')').join(' · ')||'No outstanding alerts.'}</p>:j.status==='completed'&&j.intent==='review-suppliers'&&ev.success?<><p style={{whiteSpace:'pre-wrap'}}>{supplierPlan(ev.data)}</p>{destination('suppliers','Open Suppliers')}</>:j.answer?<p style={{whiteSpace:'pre-wrap'}}>{j.answer}</p>:null}
    {j.status==='blocked'&&!j.answer&&<p>Not completed before the deadline. Try again once the computer is connected.</p>}
    {breakdown&&<AssistantBreakdown data={breakdown}/>}
    {j.evidence!=null&&<details><summary>Evidence used (aggregate only)</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(j.evidence,null,2)}</pre></details>}
   </article>})}</div>}</details>
 </section>
}
