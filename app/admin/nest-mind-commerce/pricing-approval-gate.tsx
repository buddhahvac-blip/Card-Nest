'use client';
import {useState,type FormEvent} from 'react';
import type {PricingSnapshot} from '@/lib/nest-mind-pricing-review';
import styles from './pilot.module.css';

const fields=[['wholesaleUnitCents','Actual quoted product cost'],['inboundFreightCents','Inbound freight per unit'],['outboundFulfillmentCents','Outbound shipping / packaging'],['paymentFeesCents','Payment / seller fees'],['taxAndOtherCostsCents','Duty / other variable costs']] as const;
const checks=[['identityVerified','Exact product and language checked'],['wholesaleVerified','Genuine current supplier quote checked'],['stockVerified','Available stock and quantity confirmed'],['authenticityVerified','Authenticity and seals confirmed'],['shippingAndDutyVerified','Hawaiʻi freight and duties confirmed'],['allVariableCostsVerified','Every variable cost checked'],['ownerPolicyVerified','I approve this internal price-change limit (not publication)']] as const;
type Result={status:string;reasons:string[];proposedPriceCents:number|null;marginFloorCents:number;marginBps:number;recorded:boolean};
const dollars=(n:number|null)=>n===null?'Held':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
function cents(s:string){if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))throw Error('Enter each cost in dollars, including zero where verified.');const [w,d='']=s.split('.');return Number(w)*100+Number((d+'00').slice(0,2))}
export default function PricingApprovalGate({snapshot}:{snapshot:PricingSnapshot}){
 const choices=snapshot.rows.filter(r=>r.marketReferenceCents!==null&&r.productId!==null);
 const [selected,setSelected]=useState(''),[quoteRef,setQuoteRef]=useState(''),[expires,setExpires]=useState(''),[maxChange,setMaxChange]=useState('');
 const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(fields.map(([k])=>[k,''])));
 const [flags,setFlags]=useState<Record<string,boolean>>(()=>Object.fromEntries(checks.map(([k])=>[k,false])));
 const [result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function review(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;setBusy(true);setResult(null);setError('');
  try{
   const change=Number(maxChange);if(maxChange.trim()===''||!Number.isFinite(change)||change<0||change>100)throw Error('Choose your internal maximum price-change percentage.');
   const expiry=new Date(expires+'T23:59:59-10:00').toISOString();
   const payload={requestId:crypto.randomUUID(),sku:selected,quoteReference:quoteRef.trim(),quoteExpiresAt:expiry,...Object.fromEntries(fields.map(([k])=>[k,cents(values[k])])),...flags,maxPriceChangeBps:Math.round(change*100)};
   const r=await fetch('/api/admin/nest-mind-commerce/pricing-review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const body=await r.json();if(!r.ok)throw Error(body.error||'Unable to confirm review');setResult(body);
  }catch(e){setError(e instanceof Error?e.message:'Unable to review price')}finally{setBusy(false)}
 }
 return <section className={styles.review}><h3>Internal price approval check</h3><p>Enter only verified quote facts. Missing verification holds the price. This records a review decision, not a published price or purchase.</p>
 {choices.length===0?<p>No exact market reference is available for review.</p>:<form onSubmit={review}><fieldset disabled={busy}>
 <div className={styles.fields}>
 <label>Market-matched product<select required value={selected} onChange={e=>{setSelected(e.target.value);setResult(null);setFlags(Object.fromEntries(checks.map(([k])=>[k,false])))}}><option value="">Choose product</option>{choices.map(r=><option key={r.sku} value={r.sku}>{r.sku} · {r.name} · {dollars(r.marketReferenceCents)}</option>)}</select></label>
 <label>Supplier quote reference<input required maxLength={200} value={quoteRef} placeholder="Invoice or quote reference only" onChange={e=>setQuoteRef(e.target.value)}/></label>
 <label>Quote valid through (HST)<input type="date" required value={expires} onChange={e=>setExpires(e.target.value)}/></label>
 {fields.map(([key,label])=><label key={key}>{label}<input inputMode="decimal" required value={values[key]} onChange={e=>{setValues(v=>({...v,[key]:e.target.value}));setFlags(f=>({...f,allVariableCostsVerified:false}));setResult(null)}} placeholder="0.00"/></label>)}
 <label>Maximum internal price change (%)<input inputMode="decimal" required value={maxChange} onChange={e=>{setMaxChange(e.target.value);setFlags(f=>({...f,ownerPolicyVerified:false}))}} placeholder="Enter your approved limit"/></label>
 </div>
 {checks.map(([key,label])=><label key={key} className={styles.check}><input type="checkbox" checked={flags[key]} onChange={e=>setFlags(f=>({...f,[key]:e.target.checked}))}/>{label}</label>)}
 <button type="submit" disabled={busy}>{busy?'Checking…':'Evaluate and record internal review'}</button>
 </fieldset></form>}
 <div aria-live="polite">{error&&<p role="alert">{error}</p>}{result&&<article className={styles.card}><h3>{result.status==='INTERNAL_APPROVAL_ELIGIBLE'?'Eligible for internal approval':'Held for evidence or policy'}</h3><p>Proposed reference: {dollars(result.proposedPriceCents)} · 20% margin floor: {dollars(result.marginFloorCents)} · modeled margin: {(result.marginBps/100).toFixed(2)}%</p>{result.reasons.length>0&&<ul>{result.reasons.map(reason=><li key={reason}>{reason.toLowerCase().replaceAll('_',' ')}</li>)}</ul>}<p>{result.recorded?'Review recorded.':'Review not confirmed.'} No price published.</p></article>}</div>
 </section>
}
