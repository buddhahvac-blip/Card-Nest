'use client';
import {useState} from 'react';
import styles from './pilot.module.css';

type Receipt={execution_id:string;observed_at:string;matched_messages:number;candidate_count:number};
type Draft={evidence_ref:string;source_execution_id:string;sku:string;supplier:string;quoted_on:string|null;unit_price_cents:number|null;reported_quantity:number|null};
const money=(value:number|null)=>value===null?'Unknown':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value/100);
export default function SupplierInboxReview(){
 const [receipts,setReceipts]=useState<Receipt[]>([]);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
 async function refresh(){if(busy)return;setBusy(true);setLoaded(false);setError('');try{
  const response=await fetch('/api/admin/nest-mind-commerce/supplier-inbox',{cache:'no-store'});
  if(!response.ok)throw Error('Supplier inbox storage has not been confirmed.');
  const data=await response.json();setReceipts(data.receipts);setDrafts(data.drafts);setLoaded(true);
 }catch(e){setReceipts([]);setDrafts([]);setError(e instanceof Error?e.message:'Unable to read supplier evidence.')}finally{setBusy(false)}}
 return <section className={styles.review}><h2>Supplier inbox evidence</h2>
 <p>Review receipt counts and unverified quote drafts from the isolated supplier intake. No raw email content, purchases or messages are stored or sent.</p>
 <button type="button" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking…':'Refresh supplier inbox evidence'}</button>
 <div aria-live="polite">{error&&<p role="alert">{error}</p>}
 {loaded&&<><p>{receipts.length} recent receipts · {drafts.length} recent draft quotes</p>
 {receipts.length===0&&<p>No supplier ingestion receipts recorded.</p>}
 {receipts.length>0&&<div className={styles.grid}>{receipts.map(r=><article key={r.execution_id} className={styles.card}><h3>Execution {r.execution_id}</h3><p>{new Date(r.observed_at).toLocaleString('en-US',{timeZone:'Pacific/Honolulu'})} HST</p><p>{r.matched_messages} matching message(s) · {r.candidate_count} draft candidate(s)</p></article>)}</div>}
 {drafts.length>0&&<><h3>Draft quotes requiring evidence</h3><div className={styles.grid}>{drafts.map(d=><article key={d.evidence_ref} className={styles.card}><h3>{d.sku} · {d.supplier}</h3><p>Reported unit price: {money(d.unit_price_cents)}</p><p>Reported quantity: {d.reported_quantity??'Unknown'}</p><p>Quote date: {d.quoted_on?.slice(0,10)??'Unknown'} · Source execution {d.source_execution_id}</p><p>Needs verified terms, full landed costs and actual revenue. Not an approval to buy.</p></article>)}</div></>}</>}
 </div></section>
}
