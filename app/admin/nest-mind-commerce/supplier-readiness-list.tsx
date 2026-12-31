'use client';
import {useEffect,useState} from 'react';
import type {SupplierReadiness} from '@/lib/meridian-supplier-readiness';
import styles from './pilot.module.css';
export default function SupplierReadinessList({active,compact=false}:{active:boolean;compact?:boolean}){
 const [data,setData]=useState<SupplierReadiness|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function refresh(signal?:AbortSignal){setBusy(true);setError('');try{const r=await fetch('/api/admin/nest-mind-commerce/supplier-readiness',{cache:'no-store',signal});if(!r.ok)throw Error('Supplier readiness could not be loaded.');const next=await r.json() as SupplierReadiness;if(!signal?.aborted)setData(next)}catch(e){if(!signal?.aborted){setError(e instanceof Error?e.message:'Supplier readiness unavailable.');setData(null)}}finally{if(!signal?.aborted)setBusy(false)}}
 useEffect(()=>{if(!active)return;const controller=new AbortController();void refresh(controller.signal);return()=>controller.abort()},[active]);
 return <div className={styles.supplierReadiness}><div className={styles.assistantHeader}><h3>{compact?'Supplier leads and next steps':'Recorded supplier readiness'}</h3><button type="button" disabled={busy} onClick={()=>void refresh()}>{busy?'Loading…':'Refresh list'}</button></div>
 {error?<p role="alert">{error} Try refreshing. No supplier is assumed ready.</p>:!data?<p aria-live="polite">Loading recorded suppliers…</p>:data.candidates.length===0?<p>No recorded supplier programs. Add verified supplier evidence through the approved review process; nothing is available to approve yet.</p>:<>
 <p><strong>{data.candidates.length} recorded suppliers · {data.confirmedPrograms} current confirmed programs</strong>{data.quoteCount===0?' · No actual quote reviews recorded.':' · '+data.quoteCount+' saved quote review(s); check current evidence before any order.'}</p>
 <div className={styles.assistantStack}>{data.candidates.map((p,index)=><article className={styles.supplierCandidate} key={p.id}><div className={styles.supplierCandidateHead}><h4>{index+1}. {p.name}</h4><span className={styles.statusChip} data-state="hold">{p.status}</span></div><p>{p.account} · {p.direct}</p><small>Evidence date: <time dateTime={p.observedAt}>{p.observedAt.slice(0,10)} UTC</time></small><p>{p.stockCost}</p><p><strong>Next:</strong> {p.next}</p><details><summary>Evidence and missing requirements</summary><p>{p.evidence}</p><p>{p.offer}</p>{p.missing.length>0&&<ul>{p.missing.map(m=><li key={m}>{m}</li>)}</ul>}</details>{p.source?<a className={styles.assistantLink} href={p.source} target="_blank" rel="noopener noreferrer">View recorded public source</a>:<small>Private recorded evidence; no external sign-in or email link exposed.</small>}</article>)}</div>
 <p>Read-only readiness, ranked by recorded direct-shipping potential. No supplier is authorized for a purchase or customer shipment by this list.</p></>}
 </div>
}
