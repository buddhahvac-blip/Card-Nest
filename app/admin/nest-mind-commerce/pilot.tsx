'use client';
import {useRef,useState,type FormEvent} from 'react';
import {COMMERCE_AGENTS,COST_FIELDS,type QuoteReview,type CommerceQuote} from '@/lib/nest-mind-commerce';
import styles from './pilot.module.css';
import SupplierCompare from './supplier-compare';
import OperationsReview from './operations-review';
import ActivityHistory from './activity-history';
import EvidenceReviewPanel from './evidence-review';
import AnalysisQueue from './analysis-queue';
import {submitAnalysis,type AnalysisRequest} from './analysis-submit';
import type {AuditStatus} from '@/lib/nest-mind-activity';

const tabs=[{id:'overview',label:'Overview'},{id:'agents',label:'AI agents'},{id:'suppliers',label:'Suppliers'},{id:'profit',label:'Profit check'},{id:'activity',label:'Activity log'}] as const;
type Section=typeof tabs[number]['id'];
const fields=[['revenueCents','Expected sale revenue (excluding pass-through tax)'],['productCostCents','Product acquisition'],['inboundFreightCents','Inbound shipping / landed costs'],['outboundFulfillmentCents','Outbound shipping & packaging'],['feesCents','Payment / platform fees'],['acquisitionCostCents','Customer acquisition expense'],['otherVariableCostCents','Other variable costs']] as const;
const status={ 'not-connected':'Not connected', 'manual-ready':'Manual review ready', planned:'Planned', 'foundation-ready':'Foundation built'} as const;
const dollars=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const captions={ 'needs-evidence':'Cost evidence incomplete', 'below-target':'Below margin target', 'owner-review':'Eligible for owner review'};
function cents(value:string){if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Enter a valid dollar amount for every field, including zero where applicable.');const [whole,decimal='']=value.split('.');return Number(whole)*100+Number((decimal+'00').slice(0,2));}

export default function CommercePilot(){
 const [section,setSection]=useState<Section>('overview');
 function selectSection(next:Section){setSection(next);window.scrollTo({top:0,behavior:'instant'})}
 const manualCount=COMMERCE_AGENTS.filter(agent=>agent.state==='manual-ready').length;
 const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(fields.map(([key])=>[key,''])));
 const [confirmed,setConfirmed]=useState(false);
 const [result,setResult]=useState<(QuoteReview & {auditStatus:AuditStatus})|null>(null);
 const [error,setError]=useState('');
 const [working,setWorking]=useState(false);
 const [queued,setQueued]=useState('');
 const pendingRequest=useRef<AnalysisRequest|null>(null);
 async function evaluate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(working)return;setWorking(true);setError('');setResult(null);setQueued('');
  try{
   const input={revenueCents:cents(values.revenueCents),...Object.fromEntries(COST_FIELDS.map(key=>[key,cents(values[key])])),costsConfirmed:confirmed} as CommerceQuote;
   if((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='queue'){
    setQueued(await submitAnalysis({workflow:'profitability',quote:input},pendingRequest));return;
   }
   const response=await fetch('/api/admin/nest-mind-commerce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,requestId:crypto.randomUUID()})});
   const body=await response.json();if(!response.ok)throw new Error(body.error||'Review unavailable');setResult(body as QuoteReview & {auditStatus:AuditStatus});
  }catch(e){setError(e instanceof Error?e.message:'Review unavailable');}finally{setWorking(false)}
 }
 return <main className={styles.shell}>
  <header className={styles.header}><div><p className={styles.eyebrow}>NESTRUNE / OWNER TOOLS</p><h1>Meridian</h1><p>Commerce command center</p></div><span className={styles.badge}>Private pilot</span></header>
  <nav className={styles.tabs} aria-label="Meridian sections">{tabs.map(tab=><button key={tab.id} type="button" aria-pressed={section===tab.id} onClick={()=>selectSection(tab.id)}>{tab.label}</button>)}</nav>
  <div className={styles.panel} hidden={section!=='overview'}>
   <h2>Business overview</h2><p>Choose a section to review your commerce operations. Only confirmed activity is reported.</p>
   <div className={styles.summaryGrid}>
    <article className={styles.card}><p>Available for manual review</p><strong className={styles.largeMetric}>{manualCount} / {COMMERCE_AGENTS.length}</strong><p>Agents are not yet running autonomously.</p></article>
    <article className={styles.card}><p>Target margin after variable costs</p><strong className={styles.largeMetric}>20%</strong><p>Target, not measured profit.</p></article>
   </div>
   <div className={styles.actions}><button type="button" onClick={()=>selectSection('agents')}><strong>Organize work</strong><span>Prioritize urgent tasks with the Operations Manager.</span></button><button type="button" onClick={()=>selectSection('suppliers')}><strong>Compare suppliers</strong><span>Rank up to ten offers by landed cost and profit.</span></button><button type="button" onClick={()=>selectSection('profit')}><strong>Check a deal</strong><span>Verify whether the expected margin meets the target.</span></button><button type="button" onClick={()=>selectSection('activity')}><strong>View recent reviews</strong><span>See actual recorded results and connection status.</span></button></div>
   <EvidenceReviewPanel/><section className={styles.card}><h3>Guardian safeguards</h3><p>Analysis and recommendations only. No purchases, external messages, or live store changes are enabled.</p></section>
   <p><a className={styles.backLink} href="https://nestrune-owner-feed.vercel.app/">Back to NestRune Owner dashboard</a></p>
  </div>
  <div className={styles.panel} hidden={section!=='agents'}>
  <section aria-labelledby="crew"><h2 id="crew">Meridian Operations Manager</h2><article className={styles.card}><span className={styles.roleStatus}>Foundation built</span><h3>Central work coordination</h3><p>Review tasks are owner-scoped, and a bounded analysis worker exists for supplier and profitability jobs. The command center does not confirm autonomous scheduling or external actions.</p></article><OperationsReview/><AnalysisQueue/><h2>Specialist agent team</h2><div className={styles.grid}>{COMMERCE_AGENTS.map(agent=><article key={agent.id} className={styles.card}><span className={styles.roleStatus} data-state={agent.state}>{status[agent.state]}</span><h3>{agent.name}</h3><p>{agent.purpose}</p></article>)}</div></section></div>
  <div className={styles.panel} hidden={section!=='profit'}><section aria-labelledby="margin" className={styles.review}><div><h2 id="margin">Guardian margin review</h2><p>Enter the total revenue and variable costs for an actual proposed deal. Review only — this does not execute or save an order.</p></div><form onSubmit={evaluate}><fieldset disabled={working}><div className={styles.fields}>{fields.map(([key,label])=><label key={key}>{label}<input inputMode="decimal" required placeholder="0.00" value={values[key]} onChange={e=>{setValues(v=>({...v,[key]:e.target.value}));setConfirmed(false);setQueued('');setResult(null)}}/></label>)}</div><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setQueued('');setResult(null)}}/> I have accounted for and checked every variable cost category.</label><button type="submit" disabled={working}>{working?'Reviewing…':'Review opportunity'}</button><button type="submit" value="queue" disabled={working}>Queue analysis for agent</button></fieldset></form>
  <div aria-live="polite">{queued&&<p>{queued}</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{result&&<article className={styles.result}><h3>{captions[result.disposition]}</h3><div className={styles.metrics}><div><span>Variable costs</span><strong>{dollars(result.totalCostCents)}</strong></div><div><span>Contribution profit</span><strong>{dollars(result.contributionCents)}</strong></div><div><span>Contribution margin</span><strong>{(result.marginBps/100).toFixed(2)}%</strong></div></div><p>Target: {(result.targetMarginBps/100).toFixed(0)}%. No purchase, approval or transaction was executed. Fixed overhead is not included. Activity: {result.auditStatus}.</p></article>}</div></section></div>
  <div className={styles.panel} hidden={section!=='suppliers'}><SupplierCompare/></div>
  <div className={styles.panel} hidden={section!=='activity'}><ActivityHistory/></div>
 </main>
}
