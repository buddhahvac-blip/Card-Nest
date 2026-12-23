'use client';
import {useEffect,useState} from 'react';
import {Activity,RefreshCw,ShieldCheck,PackageSearch,Target,Users,Database,CheckCircle2,CircleAlert} from 'lucide-react';
import type {OperationalSnapshot} from '@/lib/nest-mind-operational-readiness';
import styles from './pilot.module.css';

const stamp=(d:string)=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'Pacific/Honolulu'}).format(new Date(d))+' HST';
export default function OperationalReadiness(){
 const [data,setData]=useState<OperationalSnapshot|null>(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/admin/nest-mind-commerce/operational-readiness',{cache:'no-store',signal:controller.signal}).then(async response=>{
   if(!response.ok)throw new Error('Readiness unavailable');
   const result=await response.json() as OperationalSnapshot;
   if(!controller.signal.aborted)setData(result);
  }).catch(()=>{if(!controller.signal.aborted){setData(null);setError(true)}}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[version]);
 const evidenceCards=data?[
  {title:'Supplier & profit',icon:PackageSearch,display:String(data.procurement.deals.current),label:'current verified deal inputs',ready:data.procurement.deals.current>0&&data.procurement.budgetConfigured&&data.procurement.missingFreight===0,detail:data.procurement.records+' supplier references · '+data.procurement.missingFreight+' missing freight',next:data.procurement.deals.current===0?'Add a current exact-SKU quote, resale evidence and complete landed costs.':!data.procurement.budgetConfigured?'Verify the commerce capital policy before recommendation review.':data.procurement.missingFreight>0?'Resolve missing supplier freight estimates.':'Evaluate margin and capital limits in Profit check.'},
  {title:'Marketing',icon:Target,display:String(data.marketing.scenarios.current),label:'current evidenced scenarios',ready:data.marketing.scenarios.current>0&&data.marketing.budgetConfigured,detail:data.marketing.scenarios.total+' submitted scenarios · '+(data.marketing.budgetConfigured?'budget configured':'budget not configured'),next:data.marketing.scenarios.current===0?'Record an evidence-backed campaign scenario with complete costs.':!data.marketing.budgetConfigured?'Verify a marketing capital policy.':'Review projected contribution before campaign approval.'},
  {title:'Customer acquisition',icon:Users,display:String(data.customers.current),label:'current permitted relevant leads',ready:data.customers.current>0,detail:data.customers.total+' stored lead references',next:data.customers.current===0?'Provide a current lead with verified relevance and contact permission.':'Draft for owner review only; no outreach authorized.'},
  {title:'Business data',icon:Database,display:data.feeds.current+' / '+data.feeds.total,label:'current observed data feeds',ready:data.feeds.total>0&&data.feeds.current===data.feeds.total&&data.unconfirmedUnits===0,detail:data.unconfirmedUnits+' planned units without confirmed custody',next:data.unconfirmedUnits>0?'Confirm physically held inventory and quantities.':data.feeds.total===0||data.feeds.current<data.feeds.total?'Connect or refresh authorized sales, costs and traffic inputs.':'Continue validating live evidence before any action.'}
 ]:[];
 return <section className={styles.review+' '+styles.intelligence+' '+styles.operational} aria-labelledby="operational-readiness" aria-busy={loading}>
  <div className={styles.trialHeader}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><Activity aria-hidden="true"/></span><div><h2 id="operational-readiness">Operational readiness</h2><p>Verified execution receipts and current evidence gaps.</p></div></div><button className={styles.secondaryButton} type="button" disabled={loading} onClick={()=>{setLoading(true);setError(false);setData(null);setVersion(v=>v+1)}}><RefreshCw size={15} aria-hidden="true"/> {loading?'Checking…':'Refresh status'}</button></div>
  <div aria-live="polite">
   {loading&&<p>Reading the isolated pilot database…</p>}
   {error&&<p role="alert" className={styles.error}>Status unavailable. No execution or readiness was confirmed.</p>}
   {data&&<>
    <p className={styles.trialMeta}>Verified as of {stamp(data.reviewedAt)} · No AI credits used.</p>
    <div className={styles.summaryGrid}>
     <article className={styles.card}><span className={styles.roleStatus} data-state={data.execution.successes>0?'manual-ready':undefined}>{data.execution.successes>0?'Verified receipt':'No success recorded'}</span><h3>AI reasoning successes</h3><strong className={styles.largeMetric}>{data.execution.successes}</strong><p>{data.execution.lastSuccess?'Last success '+stamp(data.execution.lastSuccess):'No completed AI response on record.'}</p><p>{data.execution.fallbacks} fallback · {data.execution.failures} failed · {data.execution.unresolved} unresolved</p></article>
     <article className={styles.card}><span className={styles.roleStatus}>Isolated analysis</span><h3>Completed analysis jobs</h3><strong className={styles.largeMetric}>{data.execution.completedJobs}</strong><p>Recorded completed queue jobs for this owner; not fulfilled orders or profit.</p></article>
    </div>
    <div className={styles.sectionIntro}><div><h3>Next evidence to collect</h3><p>Readiness gates, not automatic business authority.</p></div></div>
    <div className={styles.grid}>{evidenceCards.map(item=><article key={item.title} className={styles.card}>
     <div className={styles.metricHead}><h3>{item.title}</h3><item.icon aria-hidden="true"/></div>
     <span className={styles.statusChip} data-state={item.ready?'ready':'hold'}>{item.ready?<CheckCircle2 aria-hidden="true"/>:<CircleAlert aria-hidden="true"/>}{item.ready?'Evidence for review':'Input required'}</span>
     <strong className={styles.largeMetric}>{item.display}</strong><p>{item.label}</p><p>{item.detail}</p><div className={styles.reviewOnly}><div><h3>Next step</h3><p>{item.next}</p></div></div>
    </article>)}</div>
    <p className={styles.resultFoot}><ShieldCheck size={16} aria-hidden="true"/> No spending, outbound messages, or storefront changes.</p>
   </>}
  </div>
 </section>
}
