'use client';
import {useState,type FormEvent} from 'react';
import {COMMERCE_AGENTS,COST_FIELDS,type QuoteReview,type CommerceQuote} from '@/lib/nest-mind-commerce';
import styles from './pilot.module.css';
import SupplierCompare from './supplier-compare';
import ActivityHistory from './activity-history';
import type {AuditStatus} from '@/lib/nest-mind-activity';

const fields=[['revenueCents','Expected sale revenue (excluding pass-through tax)'],['productCostCents','Product acquisition'],['inboundFreightCents','Inbound shipping / landed costs'],['outboundFulfillmentCents','Outbound shipping & packaging'],['feesCents','Payment / platform fees'],['acquisitionCostCents','Customer acquisition expense'],['otherVariableCostCents','Other variable costs']] as const;
const status={ 'not-connected':'Not connected', 'manual-ready':'Manual review ready', planned:'Planned'} as const;
const dollars=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const captions={ 'needs-evidence':'Cost evidence incomplete', 'below-target':'Below margin target', 'owner-review':'Eligible for owner review'};
function cents(value:string){if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Enter a valid dollar amount for every field, including zero where applicable.');const [whole,decimal='']=value.split('.');return Number(whole)*100+Number((decimal+'00').slice(0,2));}

export default function CommercePilot(){
 const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(fields.map(([key])=>[key,''])));
 const [confirmed,setConfirmed]=useState(false);
 const [result,setResult]=useState<(QuoteReview & {auditStatus:AuditStatus})|null>(null);
 const [error,setError]=useState('');
 const [working,setWorking]=useState(false);
 async function evaluate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(working)return;setWorking(true);setError('');setResult(null);
  try{
   const input={revenueCents:cents(values.revenueCents),...Object.fromEntries(COST_FIELDS.map(key=>[key,cents(values[key])])),costsConfirmed:confirmed} as CommerceQuote;
   const response=await fetch('/api/admin/nest-mind-commerce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,requestId:crypto.randomUUID()})});
   const body=await response.json();if(!response.ok)throw new Error(body.error||'Review unavailable');setResult(body as QuoteReview & {auditStatus:AuditStatus});
  }catch(e){setError(e instanceof Error?e.message:'Review unavailable');}finally{setWorking(false)}
 }
 return <main className={styles.shell}>
  <header className={styles.header}><div><p className={styles.eyebrow}>NEST MIND / COMMERCE</p><h1>Command Center</h1><p>Owner-only pilot • No autonomous purchases, messages or store changes.</p></div><span className={styles.badge}>Guardian: analysis only</span></header>
  <section aria-labelledby="crew"><h2 id="crew">Agent team</h2><div className={styles.grid}>{COMMERCE_AGENTS.map(agent=><article key={agent.id} className={styles.card}><span className={styles.roleStatus} data-state={agent.state}>{status[agent.state]}</span><h3>{agent.name}</h3><p>{agent.purpose}</p></article>)}</div></section>
  <section aria-labelledby="margin" className={styles.review}><div><h2 id="margin">Guardian margin review</h2><p>Enter the total revenue and variable costs for an actual proposed deal. Review only — this does not execute or save an order.</p></div><form onSubmit={evaluate}><fieldset disabled={working}><div className={styles.fields}>{fields.map(([key,label])=><label key={key}>{label}<input inputMode="decimal" required placeholder="0.00" value={values[key]} onChange={e=>{setValues(v=>({...v,[key]:e.target.value}));setResult(null)}}/></label>)}</div><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setResult(null)}}/> I have accounted for and checked every variable cost category.</label><button type="submit" disabled={working}>{working?'Reviewing…':'Review opportunity'}</button></fieldset></form>
  <div aria-live="polite">{error&&<p role="alert" className={styles.error}>{error}</p>}{result&&<article className={styles.result}><h3>{captions[result.disposition]}</h3><div className={styles.metrics}><div><span>Variable costs</span><strong>{dollars(result.totalCostCents)}</strong></div><div><span>Contribution profit</span><strong>{dollars(result.contributionCents)}</strong></div><div><span>Contribution margin</span><strong>{(result.marginBps/100).toFixed(2)}%</strong></div></div><p>Target: {(result.targetMarginBps/100).toFixed(0)}%. No purchase, approval or transaction was executed. Fixed overhead is not included. Activity: {result.auditStatus}.</p></article>}</div></section>
  <SupplierCompare/>
  <ActivityHistory/>
 </main>
}
