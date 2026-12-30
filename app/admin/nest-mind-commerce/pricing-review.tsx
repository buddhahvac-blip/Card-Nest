'use client';
import {useState} from 'react';
import type {PricingSnapshot} from '@/lib/nest-mind-pricing-review';
import styles from './pilot.module.css';
import PricingApprovalGate from './pricing-approval-gate';
type Summary={catalogCount:number;exactMappings:number;marketReferences:number;discoveryCount:number;unretrievedFiles:number};
type Wholesale={supplier_name:string;product_name:string;unit_cost_cents:number|null;min_units:number|null;max_units:number|null;quoted_on:string;source_url:string;status:string;notes:string;verifiedForPricing:false};
type Review={snapshot:PricingSnapshot|null;summary:Summary|null;wholesaleCandidates:Wholesale[];canPublish:false};
const money=(n:number|null)=>n===null?'Unknown':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const statusLabels:Record<string,string>={HOLD_PRODUCT_IDENTITY:'Exact product match needed',HOLD_MARKET_EVIDENCE:'Market evidence missing',HOLD_VERIFIED_WHOLESALE_AND_COSTS:'Verified landed costs needed',HOLD_MARGIN_FLOOR_ABOVE_MARKET:'Margin floor above market',PROPOSE_PRICE_OWNER_REVIEW:'Owner-policy review needed'};
export default function PricingReview(){
 const [data,setData]=useState<Review|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[search,setSearch]=useState(''),[filter,setFilter]=useState('all');
 async function refresh(){if(busy)return;setBusy(true);setError('');setData(null);try{
  const r=await fetch('/api/admin/nest-mind-commerce/pricing-review',{cache:'no-store'});if(!r.ok)throw Error('Pricing evidence unavailable. No prices confirmed.');setData(await r.json());
 }catch(e){setError(e instanceof Error?e.message:'Pricing review unavailable')}finally{setBusy(false)}}
 const rows=data?.snapshot?.rows.filter(r=>(filter==='all'||(filter==='market'&&r.marketReferenceCents!==null)||(filter==='missing'&&r.marketReferenceCents===null))&&[r.sku,r.name,r.game,r.language,r.productType].join(' ').toLowerCase().includes(search.toLowerCase()))??[];
 return <section className={styles.review}>
  <div className={styles.sectionIntro}><div><h2>Market pricing & product discovery</h2><p>Private evidence only. Website shelf prices, market references, and wholesale quotes are separate values.</p></div></div>
  <button type="button" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking…':'Refresh pricing review'}</button>
  {error&&<p role="alert">{error}</p>}
  {data&&data.snapshot&&data.summary&&<div aria-live="polite">
    <p><strong>{data.snapshot.status==='PARTIAL_SOURCE_EVIDENCE'?'Partial market evidence':'Daily market review'}</strong> · Feed as of {new Date(data.snapshot.feedUpdatedAt).toLocaleString('en-US',{timeZone:'Pacific/Honolulu'})} HST</p>
    <div className={styles.summaryGrid}><article className={styles.card}><h3>Exact product matches</h3><strong className={styles.largeMetric}>{data.summary.exactMappings} / {data.summary.catalogCount}</strong><p>Identity evidence, not confirmed inventory.</p></article><article className={styles.card}><h3>Market references retrieved</h3><strong className={styles.largeMetric}>{data.summary.marketReferences}</strong><p>{data.summary.unretrievedFiles} source files not retrieved.</p></article></div>
    <section className={styles.reviewOnly}><div><h3>Approval gate</h3><p>Verified identity, current market, real wholesale quote, confirmed stock/authenticity and complete landed costs must all support a 20% margin and an owner-approved price-change limit. Internal eligibility is not publication authority. No prices have been changed.</p></div></section>
    <div className={styles.fields}><label>Search the catalog<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="SKU or product name"/></label><label>Evidence filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All products</option><option value="market">Market reference available</option><option value="missing">Missing market evidence</option></select></label></div>
    <p>{rows.length} products shown. A suggested Hawaiʻi shelf price is not a confirmed transaction.</p>
    <div className={styles.pricingTableWrap}><table className={styles.pricingTable}><thead><tr><th>Product / ID</th><th>Website shelf estimate</th><th>Market reference</th><th>Review disposition</th></tr></thead><tbody>{rows.map(r=><tr key={r.sku}><td><strong>{r.sku} · {r.name}</strong><small>{r.game} · {r.language} · {r.productType}</small></td><td>{money(r.websiteSuggestedShelfCents)}</td><td>{r.marketSourceUrl?<a href={r.marketSourceUrl} target="_blank" rel="noreferrer">{money(r.marketReferenceCents)}</a>:money(r.marketReferenceCents)}</td><td>{statusLabels[r.disposition]??'Held for review'}</td></tr>)}</tbody></table></div>
    <PricingApprovalGate snapshot={data.snapshot}/>
    <h3>Wholesale candidates (unverified)</h3>
    {data.wholesaleCandidates.length===0?<p>No new proposed wholesale inputs recorded.</p>:<div className={styles.grid}>{data.wholesaleCandidates.map((q,i)=><article className={styles.card} key={q.source_url+':'+i}><span className={styles.roleStatus}>Not approved as cost</span><h3>{q.supplier_name}</h3><p>{q.product_name} · {money(q.unit_cost_cents)} quoted unit · {q.min_units??'?'} minimum</p><p>{q.notes}</p>{/^https:\/\//.test(q.source_url)&&<a href={q.source_url} target="_blank" rel="noreferrer">View supplier evidence</a>}</article>)}</div>}
    <h3>New product candidates</h3>
    {data.snapshot.discovery.length===0?<p>No discovery candidates in this snapshot.</p>:<div className={styles.grid}>{data.snapshot.discovery.map(d=><article className={styles.card} key={d.productId}><span className={styles.roleStatus}>Draft candidate</span><h3>{d.name}</h3><p>{d.game} · {d.language} · {money(d.marketReferenceCents)} market reference</p><p>Discovery does not confirm stock, cost or readiness to publish. Product art requires an exact match and verified permission; use actual inventory photos or authorized reference imagery.</p><a href={d.sourceUrl} target="_blank" rel="noreferrer">View market evidence</a>{d.officialReferenceUrl&&<p><a href={d.officialReferenceUrl} target="_blank" rel="noreferrer">Official product reference</a> · Publication permission not verified</p>}</article>)}</div>}
  </div>}
  {data&&!data.snapshot&&<p>No pricing snapshot recorded yet. Nothing can be approved.</p>}
 </section>
}
