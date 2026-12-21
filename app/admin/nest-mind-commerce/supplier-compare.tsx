'use client';
import {useRef,useState,type FormEvent} from 'react';
import {COST_FIELDS,type CommerceQuote} from '@/lib/nest-mind-commerce';
import type {SupplierComparison} from '@/lib/nest-mind-supplier';
import type {AuditStatus} from '@/lib/nest-mind-activity';
import styles from './pilot.module.css';
import {submitAnalysis,type AnalysisRequest} from './analysis-submit';
const labels=['Product cost','Inbound freight','Outbound shipping & packing','Payment / platform fees','Customer acquisition','Other variable costs'];
type Entry={supplier:string;sourceReference:string;quoteDate:string;verified:boolean;costsConfirmed:boolean;costs:string[]};
const empty=():Entry=>({supplier:'',sourceReference:'',quoteDate:'',verified:false,costsConfirmed:false,costs:COST_FIELDS.map(()=> '')});
const cents=(v:string)=>{if(!/^\d{1,7}(\.\d{1,2})?$/.test(v))throw new Error('Enter every cost, including zero where applicable.');return Math.round(Number(v)*100)};
const usd=(v:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100);
export default function SupplierCompare(){
 const [product,setProduct]=useState(''),[quantity,setQuantity]=useState(''),[revenue,setRevenue]=useState('');
 const [offers,setOffers]=useState<Entry[]>([empty(),empty()]);
 const [result,setResult]=useState<(SupplierComparison & {auditStatus:AuditStatus})|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [queued,setQueued]=useState('');
 const pendingRequest=useRef<AnalysisRequest|null>(null);
 function patch(i:number,value:Partial<Entry>){setQueued('');setOffers(old=>old.map((o,j)=>i===j?{...o,...value}:o));setResult(null)}
 function addOffer(){setQueued('');setOffers(old=>old.length<10?[...old,empty()]:old);setResult(null);setError('')}
 function removeOffer(i:number){setQueued('');setOffers(old=>old.length>2?old.filter((_,j)=>j!==i):old);setResult(null);setError('')}
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(busy)return;setBusy(true);setError('');setResult(null);setQueued('');
  try{const payload={requestId:crypto.randomUUID(),product,quantity:Number(quantity),offers:offers.map(o=>({supplier:o.supplier,sourceReference:o.sourceReference,quoteDate:o.quoteDate,verified:o.verified,quote:{revenueCents:cents(revenue),costsConfirmed:o.costsConfirmed,...Object.fromEntries(COST_FIELDS.map((k,i)=>[k,cents(o.costs[i])]))} as CommerceQuote}))};
   if((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='queue'){
    setQueued(await submitAnalysis({workflow:'supplier',product:payload.product,quantity:payload.quantity,offers:payload.offers},pendingRequest));return;
   }
   const r=await fetch('/api/admin/nest-mind-commerce/supplier',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const b=await r.json();if(!r.ok)throw new Error(b.error||'Comparison unavailable');setResult(b);
  }catch(e){setError(e instanceof Error?e.message:'Comparison unavailable')}finally{setBusy(false)}
 }
 return <section className={styles.review} aria-labelledby="supplier-review"><h2 id="supplier-review">Supplier quote comparison</h2><p>Compare two to ten actual offers for the same exact item, language, condition and quantity delivered to Hawaii. Enter totals for the entire lot, not per box. No supplier is contacted.</p>
 <form onSubmit={submit}><fieldset disabled={busy}><div className={styles.fields}>
 <label>Exact product / SKU<input required maxLength={200} value={product} onChange={e=>{setProduct(e.target.value);setQueued('');setOffers(old=>old.map(o=>({...o,verified:false,costsConfirmed:false})));setResult(null)}}/></label>
 <label>Quantity<input required type="number" min={1} max={10000} value={quantity} onChange={e=>{setQuantity(e.target.value);setQueued('');setOffers(old=>old.map(o=>({...o,verified:false,costsConfirmed:false})));setResult(null)}}/></label>
 <label>Expected total sale revenue (USD, excluding tax)<input required inputMode="decimal" value={revenue} onChange={e=>{setRevenue(e.target.value);setQueued('');setOffers(old=>old.map(o=>({...o,costsConfirmed:false})));setResult(null)}}/></label></div>
 <div className={styles.grid}>{offers.map((o,i)=><article key={i} className={styles.card}><h3>Supplier {i+1}</h3>{offers.length>2&&<button type="button" onClick={()=>removeOffer(i)} aria-label={`Remove supplier ${i+1}`}>Remove offer</button>}<div className={styles.fields}>
 <label>Supplier<input required maxLength={100} value={o.supplier} onChange={e=>patch(i,{supplier:e.target.value,verified:false})}/></label>
 <label>Quote reference (no personal or payment data)<input required maxLength={200} value={o.sourceReference} onChange={e=>patch(i,{sourceReference:e.target.value,verified:false})}/></label>
 <label>Quote date<input required type="date" value={o.quoteDate} onChange={e=>patch(i,{quoteDate:e.target.value,verified:false})}/></label>
 {labels.map((label,j)=><label key={label}>{label} (USD)<input required inputMode="decimal" value={o.costs[j]} onChange={e=>patch(i,{costs:o.costs.map((v,k)=>j===k?e.target.value:v),costsConfirmed:false})}/></label>)}</div>
 <label className={styles.check}><input type="checkbox" checked={o.verified} onChange={e=>patch(i,{verified:e.target.checked})}/> I verified supplier legitimacy, product and quote.</label>
 <label className={styles.check}><input type="checkbox" checked={o.costsConfirmed} onChange={e=>patch(i,{costsConfirmed:e.target.checked})}/> All variable costs confirmed, including freight to Hawaii.</label>
 </article>)}</div><p>{offers.length} of 10 offers</p>{offers.length<10&&<button type="button" onClick={addOffer}>Add another supplier</button>}<button type="submit" disabled={busy}>{busy?'Comparing…':'Compare offers'}</button><button type="submit" value="queue" disabled={busy}>Queue supplier analysis</button></fieldset></form>
 <div aria-live="polite">{queued&&<p>{queued}</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{result&&<article className={styles.result}><h3>{result.recommendedIndex===null?'No eligible offer':result.offers[result.recommendedIndex].supplier+' is the strongest eligible offer'}</h3>{result.offers.map((o,i)=><div key={i} className={styles.card}><h3>{o.supplier}</h3><p>{o.reason} · quote {o.quoteDate}</p><div className={styles.metrics}><div><span>Landed cost</span><strong>{usd(o.landedCostCents)}</strong></div><div><span>Contribution</span><strong>{usd(o.review.contributionCents)}</strong></div><div><span>Margin</span><strong>{(o.review.marginBps/100).toFixed(2)}%</strong></div></div></div>)}<p>Recommendation only; not an approval or purchase. Quotes older than 30 days require re-verification. Activity: {result.auditStatus}.</p></article>}</div>
 </section>
}
