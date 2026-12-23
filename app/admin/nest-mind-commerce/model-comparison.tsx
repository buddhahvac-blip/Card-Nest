'use client';
import {useState} from 'react';
import {BrainCircuit,Copy,CheckCircle2,CircleAlert,Laptop} from 'lucide-react';
import {reasoningTask,parseLocalRanking,compareOrder,plan,type ReasoningSnapshot} from '@/lib/nest-mind-reasoning-contract';
import styles from './pilot.module.css';

type CloudReference={status:string;model:string|null;priorities:{id:string;label:string}[];evidence:ReasoningSnapshot;elapsedMs:number};
const scenarios=[
 {name:'Unconfirmed inventory (practice)',data:{catalogCount:20,freshMarketSkuCount:2,supplierCount:3,unconfirmedUnits:15,missingFeeds:2}},
 {name:'Fresh market, missing costs (practice)',data:{catalogCount:12,freshMarketSkuCount:12,supplierCount:4,unconfirmedUnits:0,missingFeeds:1}},
 {name:'Early supplier discovery (practice)',data:{catalogCount:0,freshMarketSkuCount:0,supplierCount:0,unconfirmedUnits:0,missingFeeds:3}}
];
export default function ModelComparison({reference}:{reference:CloudReference|null}){
 const [selection,setSelection]=useState(reference?.status==='ai-prioritized'?'cloud':'0');
 const [answer,setAnswer]=useState(''),[elapsed,setElapsed]=useState(''),[checked,setChecked]=useState(false),[copied,setCopied]=useState('');
 const cloud=selection==='cloud'&&reference?.status==='ai-prioritized'?reference:null;
 const selected=scenarios[Number(selection)]??scenarios[0];
 const data=cloud?cloud.evidence:selected.data;
 const task=reasoningTask(data);
 const prompt=task.messages[0].content+'\n\n'+task.messages[1].content;
 const valid=checked?parseLocalRanking(answer,data):null;
 const cloudOrder=cloud?parseLocalRanking(JSON.stringify({priorities:cloud.priorities.map(item=>item.id)}),data):null;
 const comparison=valid&&cloudOrder?compareOrder(valid,cloudOrder):null;
 async function copy(text:string,label:string){try{await navigator.clipboard.writeText(text);setCopied(label)}catch{setCopied('Copy unavailable — select the prompt manually.');}}
 return <article className={styles.card+' '+styles.modelComparison}>
  <div className={styles.sectionHeading}><span className={styles.sectionIcon}><Laptop aria-hidden="true"/></span><div><h3>Local model comparison</h3><p>Benchmark your laptop without connecting it to the public storefront.</p></div></div>
  <p>Run the same bounded reasoning task locally. No AI call is made when you prepare or check local results. Practice inputs are synthetic and cannot become business evidence.</p>
  <label>Test scenario<select value={selection} onChange={e=>{setSelection(e.target.value);setAnswer('');setElapsed('');setChecked(false);setCopied('')}}>{reference?.status==='ai-prioritized'&&<option value="cloud">Same evidence as latest cloud result</option>}{scenarios.map((item,index)=><option key={item.name} value={String(index)}>{item.name}</option>)}</select></label>
  {cloud?<p className={styles.roleStatus} data-state="manual-ready">Verified cloud reference: {cloud.model} · {(cloud.elapsedMs/1000).toFixed(1)}s request time</p>:<p>Practice mode · no cloud comparison yet. For a paired test, use the owner-initiated cloud reasoning trial above and select its frozen evidence.</p>}
  <label>Instructions and evidence (copy into LM Studio)<textarea readOnly value={prompt} rows={5}/></label>
  <div className={styles.buttonRow}><button type="button" className={styles.secondaryButton} onClick={()=>void copy(prompt,'Full prompt copied.')}><Copy size={16} aria-hidden="true"/>Copy full prompt</button></div>
  <details><summary>Separate system and user messages for API testing</summary><label>System message<textarea readOnly rows={4} value={task.messages[0].content}/></label><label>User message<textarea readOnly rows={3} value={task.messages[1].content}/></label></details>
  <p aria-live="polite">{copied}</p>
  <label>Paste the local model's final JSON response<textarea placeholder='{"priorities":[…]}' rows={4} maxLength={4096} value={answer} onChange={e=>{setAnswer(e.target.value);setChecked(false)}}/></label>
  <label>Local response time in seconds (optional)<input type="number" min="0" step="0.1" value={elapsed} onChange={e=>setElapsed(e.target.value)} placeholder="Measured in LM Studio"/></label>
  <div className={styles.buttonRow}><button type="button" className={styles.primaryButton} disabled={!answer.trim()} onClick={()=>setChecked(true)}><BrainCircuit size={16} aria-hidden="true"/>Check local result</button></div>
  {checked&&<div className={styles.reasoningResult} aria-live="polite">
   <span className={styles.statusChip} data-state={valid?'ready':'hold'}>{valid?<CheckCircle2 aria-hidden="true"/>:<CircleAlert aria-hidden="true"/>}{valid?'Valid bounded response':'Invalid response'}</span>
   {valid?<><p>Returned every required action exactly once, with no extra fields.</p><ol className={styles.priorityList} role="list">{plan(valid).map(item=><li key={item.id}>{item.label}</li>)}</ol>
    {comparison&&<div className={styles.summaryGrid}><div className={styles.card}><strong className={styles.largeMetric}>{comparison.agreedPairs}/{comparison.totalPairs}</strong><p>Pairwise order agreement with cloud</p></div><div className={styles.card}><strong className={styles.largeMetric}>{comparison.topMatches?'Same':'Different'}</strong><p>First-ranked action</p></div></div>}
    {elapsed.trim()&&Number.isFinite(Number(elapsed))&&Number(elapsed)>0&&<p>Local time: {Number(elapsed).toFixed(1)}s (owner-reported).</p>}
    <p>{comparison?'Agreement measures similarity, not correctness.':'No paired cloud result for this practice scenario.'} Validate actual business recommendations and margins separately.</p></>:<p>Expected only JSON with a priorities array containing each allowed action ID exactly once. If the final response includes extra commentary or code fences, that attempt fails the strict format check.</p>}
  </div>}
  <p>Local response and timing stay in this page session. Manual comparisons do not count as verified execution receipts. Never enable public access to your local model server.</p>
 </article>
}
