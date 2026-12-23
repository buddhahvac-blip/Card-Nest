'use client';
import {useEffect,useState} from 'react';
import {BrainCircuit,RefreshCw,Sparkles,ShieldCheck,CheckCircle2,CircleAlert,Clock3,Database} from 'lucide-react';
import type {reasoningReadiness} from '@/lib/nest-mind-reasoning';
import type {EvidenceReview} from '@/lib/nest-mind-evidence-review';
import {recommendStrategies} from '@/lib/meridian-recommendations';
import {creativeReview} from '@/lib/meridian-creative';
import styles from './pilot.module.css';
import ModelComparison from './model-comparison';
import type {ReasoningSnapshot} from '@/lib/nest-mind-reasoning-contract';

const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'Pacific/Honolulu'}).format(new Date(date))+' HST';
export default function EvidenceReviewPanel(){
 const [review,setReview]=useState<EvidenceReview|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [readiness,setReadiness]=useState<(ReturnType<typeof reasoningReadiness>&{queueState:'paused'|'review-enabled'|'unavailable'})|null>(null);
 const [readinessChecked,setReadinessChecked]=useState(false);
 const [readinessVersion,setReadinessVersion]=useState(0);
 useEffect(()=>{
  let active=true;
  fetch('/api/admin/nest-mind-commerce/reasoning',{cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('Readiness unavailable');
   const data=await response.json();if(active)setReadiness(data);
  }).catch(()=>{if(active)setReadiness(null)}).finally(()=>{if(active)setReadinessChecked(true)});
  return ()=>{active=false};
 },[readinessVersion]);
 const [reasoning,setReasoning]=useState<{status:string;model:string|null;priorities:{id:string;label:string}[];reason?:string;evidence:ReasoningSnapshot;reviewedAt:string;elapsedMs:number}|null>(null);
 async function runReasoning(){
  setBusy(true);setReasoning(null);setError('');
  const started=performance.now();
  try{const response=await fetch('/api/admin/nest-mind-commerce/reasoning',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const result=await response.json();if(!response.ok)throw Error(result.error||'Reasoning unavailable');setReasoning({...result,elapsedMs:performance.now()-started})}catch(e){setError(e instanceof Error?e.message:'Reasoning unavailable')}finally{setBusy(false)}
 }
 async function refresh(){
  setBusy(true);setReview(null);setError('');
  try{
   const response=await fetch('/api/admin/nest-mind-commerce/evidence',{cache:'no-store'});
   if(!response.ok)throw new Error('Evidence review unavailable.');
   setReview(await response.json() as EvidenceReview);
  }catch{setError('Evidence review unavailable. No new findings were confirmed.')}
  finally{setBusy(false)}
 }
 const trialState=readinessChecked?(readiness?.configured&&readiness.queueState==='review-enabled'?'ready':'hold'):'checking';
 const trialLabel=trialState==='ready'?'Trial ready':trialState==='checking'?'Checking readiness':!readiness?'Unavailable':readiness.queueState==='paused'?'Queue paused':readiness.queueState==='unavailable'?'Queue unavailable':'Rules-based review';
 const resolved=reasoning?.status==='ai-prioritized';
 return <section className={styles.review+' '+styles.intelligence} aria-labelledby="evidence-review" aria-busy={busy}>
  <div className={styles.sectionHeading}><span className={styles.sectionIcon}><BrainCircuit aria-hidden="true"/></span><div><h2 id="evidence-review">Agent evidence review</h2><p>Review business evidence and rank operations priorities.</p></div></div>
  <div className={styles.intelligenceBody}>
   <article className={styles.trialCard}>
    <div className={styles.trialHeader}><div><h3>AI reasoning trial</h3><p>Owner-initiated intelligence · Review only</p></div><span className={styles.statusChip} data-state={trialState}>{trialState==='ready'?<CheckCircle2 aria-hidden="true"/>:trialState==='checking'?<Clock3 aria-hidden="true"/>:<CircleAlert aria-hidden="true"/>}{trialLabel}</span></div>
    {!readinessChecked?<p className={styles.trialMeta}>Checking preview configuration…</p>:!readiness?<p className={styles.trialMeta}>Trial configuration could not be confirmed. No model call was made.</p>:<>
     <p className={styles.trialMeta}>{readiness.configured?'Preview configuration complete. Run a manual test to verify the provider response.':'AI trial not enabled. Rules-based priorities remain available when review is enabled.'}</p>
     {readiness.blockers.length>0&&<ul>{readiness.blockers.map(blocker=><li key={blocker}>{blocker}</li>)}</ul>}
     <p className={styles.trialMeta}>Review queue: <strong>{readiness.queueState==='review-enabled'?'Enabled':readiness.queueState==='paused'?'Paused':'Connection unavailable'}</strong></p>
    </>}
    <div className={styles.buttonRow}>
     <button className={styles.primaryButton} type="button" disabled={busy||readiness?.queueState!=='review-enabled'} onClick={()=>void runReasoning()}><Sparkles aria-hidden="true"/>{busy?'Reviewing…':readiness?.configured?'Test agent reasoning':'Review priorities (rules-based)'}</button>
     <button className={styles.secondaryButton} type="button" disabled={!readinessChecked||busy} onClick={()=>{setReadinessChecked(false);setReadiness(null);setReadinessVersion(v=>v+1)}}><RefreshCw aria-hidden="true"/>Recheck trial readiness</button>
    </div>
    <p className={styles.trialMeta}>Trial configuration does not authorize purchases, messages or storefront changes.</p>
   </article>
   <div aria-live="polite">
    {reasoning&&<article className={styles.reasoningResult}><div className={styles.resultHeader}><div><h3>Operations priorities</h3><p>{resolved?'AI-ranked with '+reasoning.model:'Deterministic fallback — no verified AI result.'}</p></div><span className={styles.statusChip} data-state={resolved?'ready':'hold'}>{resolved?<CheckCircle2 aria-hidden="true"/>:<CircleAlert aria-hidden="true"/>}{resolved?'AI result':'Rules-based'}</span></div><ol className={styles.priorityList} role="list">{reasoning.priorities.map(item=><li key={item.id}>{item.label}</li>)}</ol><p className={styles.resultFoot}><ShieldCheck aria-hidden="true"/>Review only. No business action authorized.</p></article>}
   </div>
   <ModelComparison key={reasoning?.reviewedAt??'practice'} reference={reasoning}/>
   <article className={styles.card}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><Database aria-hidden="true"/></span><div><h3>Business evidence</h3><p>Read the latest isolated business references. No new market data is fetched or prices changed.</p></div></div><div className={styles.buttonRow}><button className={styles.secondaryButton} type="button" disabled={busy} onClick={()=>void refresh()}><RefreshCw aria-hidden="true"/>{busy?'Reviewing evidence…':'Run evidence review'}</button></div></article>
  </div>
  <div aria-live="polite">
   {error&&<p role="alert" className={styles.error}>{error}</p>}
   {review&&<>
    <p>Reviewed {dateLabel(review.reviewedAt)}. Analysis only; no orders or actions executed.</p>
    <div className={styles.summaryGrid}>
     <article className={styles.card}><h3>Market Intelligence</h3><strong className={styles.largeMetric}>{review.freshMarketSkuCount} / {review.catalogCount}</strong><p>Exact catalog SKUs with fresh national index references; not local sold prices.</p></article>
     <article className={styles.card}><h3>Supplier Acquisition</h3><strong className={styles.largeMetric}>{review.supplierCount}</strong><p>Imported records; none is qualified by this review.</p></article>
     <article className={styles.card}><h3>Inventory & Catalog</h3><strong className={styles.largeMetric}>{review.unconfirmedUnits}</strong><p>Planned units with unconfirmed custody; not stock available for sale.</p></article>
     <article className={styles.card}><h3>Profitability</h3><strong className={styles.largeMetric}>Hold</strong><p>Verify landed Hawaii costs, fees, shipping and achievable revenue before applying the 20% margin gate.</p></article>
    </div>
    <h3>Meridian Strategist</h3><p>Evidence-driven opportunities for profit and creative customer experiences. All are research-only until costs, demand, brand fit and risk are verified.</p><div className={styles.grid}>{recommendStrategies(review).map(item=><article className={styles.card} key={item.id}><span className={styles.roleStatus}>Research required</span><h3>{item.title}</h3><p>{item.evidence}</p><p>{item.next}</p><p>Projected profit: unavailable. Execution not authorized.</p></article>)}</div><h3>Creative Intelligence Director</h3><p>Original brand experiences for customer validation, not approved campaigns.</p><div className={styles.grid}>{creativeReview(review).map(item=><article className={styles.card} key={item.id}><h3>{item.title}</h3><p>{item.experience}</p><p>Success measure: {item.metric}</p><p>{item.validation}</p>{item.inventoryBlocked&&<p>Inventory confirmation required.</p>}<ul>{item.guardrails.map(rule=><li key={rule}>{rule}</li>)}</ul><p>Profit unverified. Research only.</p></article>)}</div><h3>Market comparisons</h3>
    <p>Catalog minus national index, before Hawaii shipping or local market adjustments. A difference is not a price-change instruction.</p>
    {review.market.length===0&&<p>No usable market index references.</p>}
    <div className={styles.grid}>{review.market.map(item=><article className={styles.card} key={item.sku}>
     <span className={styles.roleStatus}>{item.status==='reference-only'?'Reference only':item.status==='stale'?'Stale — refresh required':'Future timestamp — hold'}</span>
     <h3>{item.product}</h3><p>{item.sku} · {item.availability}</p>
     <p>Catalog: <strong>{money(item.catalogCents)}</strong> · National index: <strong>{money(item.indexCents)}</strong></p>
     <p>Raw difference: {money(item.differenceCents)} · Shipping: {item.shippingCents===null?'unknown':money(item.shippingCents)}</p>
     <p><a className={styles.backLink} href={item.sourceUrl} target="_blank" rel="noreferrer">View item source</a> · {item.sourceName}</p><p>Observed {dateLabel(item.observedAt)}</p>
    </article>)}</div>
    {review.rejectedMarketRows>0&&<p>{review.rejectedMarketRows} inconsistent or unsupported references excluded.</p>}
    <h3>Procurement evidence</h3>
    {review.suppliers.length===0?<p>No imported supplier references.</p>:<ul>{review.suppliers.map(item=><li key={item.kind+':'+item.status}>{item.kind} — {item.status}: {item.count}</li>)}</ul>}
    <p>Request a current exact-SKU wholesale quote, quantity, availability, expiry and Hawaii freight before qualification.</p>
    <h3>Operations Manager: data gaps</h3>
    {review.feeds.length===0?<p>No feed-status records; data connections not confirmed.</p>:<ul>{review.feeds.map(feed=><li key={feed.key}>{feed.key}: {feed.fresh?'recent observation; verify scope':feed.status==='observed'?'stale or missing timestamp':feed.status}{feed.sourceAsOf?' · '+dateLabel(feed.sourceAsOf):''}</li>)}</ul>}
    <p>Growth, fulfillment, retention and communications still need authorized, verified source integrations. No outreach or store writes.</p>
   </>}
  </div>
 </section>
}
