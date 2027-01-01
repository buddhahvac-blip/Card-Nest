'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {ProblemEntry,ProblemOptions,ProblemReport,ProblemScope} from '@/lib/meridian-problem-solver-contract';
import styles from './pilot.module.css';
const endpoint='/api/admin/nest-mind-commerce/problem-solver';
const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const format=(r:string)=>r.replaceAll('_',' ').toLowerCase();
const title=(s:ProblemScope)=>s.intent==='investigate-supplier'?'General supplier investigation':s.intent==='diagnose-margin'?'Verified cost and margin recalculation':'Compare supplier offers for a product';
function Report({report}: {report:ProblemReport}){
 const general=report.scope.intent==='investigate-supplier';
 return <div className={styles.assistantStack}>
  <p><strong className={styles.statusChip} data-state={report.decision==='HELD'?'hold':'ready'}>{report.decision==='HELD'?'Held — evidence missing or ineligible':'Eligible for internal review only'}</strong> · {general?'General supplier review':`${report.scope.sku} · ${report.scope.quantity} unit(s) to ${report.scope.destinationRegion}`}</p>
  {!general&&<p>{report.marketReference?'Dated market reference (not actual sale): '+money(report.marketReference.unitCents)+' · '+report.marketReference.observedAt.slice(0,10):'Exact current market reference unavailable.'}</p>}
  {report.reasons.length>0&&<details className={styles.scanFold}><summary>{report.reasons.length} report limitations · see why</summary><ul>{report.reasons.map(r=><li key={r}>{format(r)}</li>)}</ul></details>}
  {report.candidates.length===0?<p>No matching supplier evidence. Nothing confirmed.</p>:report.candidates.map(c=><article key={c.supplierId} className={styles.supplierCandidate}>
   <h4>{c.supplierName}</h4><p>{c.account} · {c.directFulfillment} · {c.offerAccess}</p>
   <p>{c.decision==='HELD'?'Held':'Internal review eligible (not externally approved)'}</p>{general&&<p><strong>Next step:</strong> {c.nextStep}</p>}
   {c.reasons.length>0&&<details className={styles.scanFold}><summary>{c.reasons.length} missing requirements / limits</summary><ul>{c.reasons.map(r=><li key={r}>{format(r)}</li>)}</ul></details>}
   {c.calculation?<><p>Projected revenue {money(c.calculation.projectedRevenueCents)} · verified-review variable costs {money(c.calculation.allVariableCostsCents)} · contribution {money(c.calculation.contributionCents)}</p>
   <p><strong>{(c.calculation.marginBps/100).toFixed(2)}%</strong> modeled margin · {money(c.calculation.minimumUnitPriceCents)} minimum modeled unit price for 20%</p></>:<p>{general?'Product-level cost and margin are not part of this investigation.':'Verified complete cost comparison unavailable; no margin asserted.'}</p>}
   <details className={styles.scanFold}><summary>Full evidence, references and dates</summary>{general&&<p><strong>Recorded evidence:</strong> {c.programSummary}</p>}
    <p>Program: {c.evidence.programEvidenceKey??'missing'} · {c.termsObservedAt??'unknown'}</p>
    <p>Quote review: {c.evidence.offerReviewRequestId??'missing'} · {c.offerObservedAt??'unknown'} · expiry {c.quoteExpiresAt??'unknown'}</p>
    <p>Market snapshot: {c.evidence.snapshotKey??'missing'}</p>
   </details>
  </article>)}
  <small>Private analysis only. No email, listing, purchase, quote to customer, or supplier-record change is authorized.</small>
 </div>
}
export default function ProblemSolver({active,chosenSupplier,onClearSupplier}:{active:boolean;chosenSupplier:string;onClearSupplier:()=>void}){
 const [options,setOptions]=useState<ProblemOptions|null>(null),[intent,setIntent]=useState<ProblemScope['intent']>('investigate-supplier'),
 [sku,setSku]=useState(''),[supplierId,setSupplierId]=useState(''),[region,setRegion]=useState('HI'),[quantity,setQuantity]=useState('1'),
 [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[focused,setFocused]=useState('');
 const pending=useRef<{key:string;id:string}|null>(null);
 const anchor=useRef<HTMLDivElement|null>(null);
 async function refresh(signal?:AbortSignal){
  try{const r=await fetch(endpoint,{cache:'no-store',signal});if(!r.ok)throw Error('Private Problem Solver is not connected. No task was started.');const next=await r.json() as ProblemOptions;if(!signal?.aborted)setOptions(next);}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Problem Solver unavailable.')}
 }
 useEffect(()=>{if(!active)return;const c=new AbortController();void refresh(c.signal);return()=>c.abort()},[active]);
 useEffect(()=>{if(chosenSupplier){setIntent('investigate-supplier');setSupplierId(chosenSupplier);setFocused('');anchor.current?.scrollIntoView({behavior:'smooth',block:'start'});onClearSupplier()}},[chosenSupplier,onClearSupplier]);
 async function post(body:unknown){
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const b=await r.json();if(!r.ok)throw Error(b.reason?format(b.reason):b.error||'Private investigation unavailable.');return b;
 }
 async function propose(e:FormEvent){
  e.preventDefault();if(busy)return;setBusy(true);setError('');setMessage('');
  try{
   let scope:ProblemScope;
   if(intent==='investigate-supplier'){
    if(!options?.suppliers.some(p=>p.id===supplierId))throw Error('Select the recorded supplier.');
    scope={intent,sku:null,productId:null,destinationRegion:null,quantity:null,supplierId};
   }else{
    const p=options?.products.find(p=>p.sku===sku);if(!p)throw Error('Select an exact English product.');
    if(intent==='diagnose-margin'&&!supplierId)throw Error('Select the recorded supplier.');
    scope={intent,sku:p.sku,productId:p.productId,destinationRegion:region.trim().toUpperCase(),quantity:Number(quantity),supplierId:intent==='diagnose-margin'?supplierId:null};
   }
   const key=JSON.stringify(scope),requestId=pending.current?.key===key?pending.current.id:crypto.randomUUID();pending.current={key,id:requestId};
   await post({action:'propose',requestId,scope});pending.current=null;setFocused(requestId);await refresh();
   setMessage('Private diagnostic proposal recorded. Review the exact evidence and approve saving a report.');
  }catch(e){setError(e instanceof Error?e.message:'Could not prepare proposal.')}finally{setBusy(false)}
 }
 async function execute(p:ProblemEntry){
  if(busy)return;setBusy(true);setError('');setMessage('');
  try{const body=p.status==='queued'?{action:'resume',requestId:p.requestId,proposalDigest:p.proposalDigest}:{action:'approve',requestId:p.requestId,proposalDigest:p.proposalDigest,approved:true};
   const b=await post(body);setFocused(p.requestId);await refresh();
   setMessage(b.status==='completed'?'Private diagnostic report saved and verified. The underlying supplier or customer issue remains open.':'Private task held. Refresh evidence, create a new proposal, and review before approving.');
  }catch(e){setError(e instanceof Error?e.message:'Could not finish private task.');await refresh()}finally{setBusy(false)}
 }
 const sorted=[...(options?.history??[])].sort((a,b)=>Number(b.requestId===focused)-Number(a.requestId===focused));
 return <div ref={anchor} className={styles.review}>
  <div className={styles.assistantHeader}><h3>Fix / investigate a sourcing problem</h3><button type="button" disabled={busy} onClick={()=>void refresh()}>Refresh</button></div>
  <p>Review a supplier's program and next steps, or select a product to compare exact costs. Use recorded evidence, not AI guesses. Meridian prepares a private report; approve its specific scope before saving. Unknown costs are held, not treated as zero.</p>
  {error&&<p role="alert">{error}</p>}
  {!options?<p>Waiting for private Problem Solver storage.</p>:<>
   <form onSubmit={propose}>
    <fieldset disabled={busy}><div className={styles.fields}>
     <label>What do you want investigated?<select value={intent} onChange={e=>setIntent(e.target.value as ProblemScope['intent'])}><option value="investigate-supplier">Investigate supplier (no product needed)</option><option value="compare-supplier-offers">Compare offers for an exact product</option><option value="diagnose-margin">Recalculate recorded provider cost and margin</option></select></label>
     {intent!=='compare-supplier-offers'&&<label>Recorded supplier<select required value={supplierId} onChange={e=>setSupplierId(e.target.value)}><option value="">Select supplier</option>{options.suppliers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
     {intent!=='investigate-supplier'&&<><label>Exact English product<select required value={sku} onChange={e=>setSku(e.target.value)}><option value="">Select product</option>{options.products.map(p=><option value={p.sku} key={p.sku}>{p.sku} · {p.name}</option>)}</select></label>
     <label>Delivery state<input required value={region} maxLength={2} pattern="[A-Za-z]{2}" onChange={e=>setRegion(e.target.value)} aria-label="Delivery state"/></label>
     <label>Quantity<input required type="number" min={1} max={20} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label></>}
    </div><button type="submit">Investigate / prepare private fix report</button></fieldset>
   </form>
   <p aria-live="polite">{message}</p>
   <h4>Private investigation history ({sorted.length})</h4>{sorted.length===0?<p>No private investigations yet.</p>:sorted.map(p=><article className={styles.card} key={p.requestId}>
    <h4>{title(p.scope)}</h4><p>{p.scope.intent==='investigate-supplier'?(p.preview.candidates[0]?.supplierName??p.scope.supplierId):p.scope.sku} · <strong className={styles.statusChip} data-state={p.status}>{p.status==='completed'?'Report saved':p.status==='blocked'?'Held / blocked':p.status==='queued'?'Approved, report queued':'Review proposal'}</strong> · {new Date(p.createdAt).toLocaleString()}</p>
    {p.artifact?.kind==='blocked-private-task'?<p>{format(p.artifact.reason)}. Nothing outside this private task changed.</p>:<details open={p.requestId===focused||p.status==='proposed'}><summary>{p.artifact?.kind==='private-problem-report'?'Saved diagnostic and evidence':'Proposed report preview and evidence'}</summary><Report report={p.artifact?.kind==='private-problem-report'?p.artifact.report:p.preview}/></details>}
    {p.status==='proposed'&&<><p>Approval expires {new Date(p.expiresAt).toLocaleTimeString()}. This approves only saving the shown private diagnostic.</p><button className={styles.approveButton} type="button" disabled={busy||Date.parse(p.expiresAt)<=Date.now()} onClick={()=>void execute(p)}>Approve and save private report</button></>}
    {p.status==='queued'&&<button type="button" disabled={busy} onClick={()=>void execute(p)}>Finish approved private report</button>}
   </article>)}
  </>}
 </div>
}
