'use client';
import {useState} from 'react';
import type {WhatnotSnapshot} from '@/lib/nest-mind-whatnot-read';
import styles from './pilot.module.css';
export default function WhatnotObservation(){
 const [result,setResult]=useState<WhatnotSnapshot|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function refresh(){if(busy)return;setBusy(true);setResult(null);setError('');try{const r=await fetch('/api/admin/nest-mind-commerce/whatnot',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store'});const body=await r.json();if(!r.ok)throw Error(body.error||'Sales check unavailable');setResult(body)}catch(e){setError(e instanceof Error?e.message:'Sales check unavailable')}finally{setBusy(false)}}
 return <section className={styles.review} aria-labelledby="whatnot-observation"><h2 id="whatnot-observation">Whatnot sales observation</h2><p>Read a sample of the five latest orders and their item quantities. No stock or listings are changed.</p><button className={styles.primaryButton} type="button" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking Whatnot…':'Check recent Whatnot sales'}</button>
 <div aria-live="polite">{error&&<p role="alert" className={styles.error}>{error}</p>}{result&&<article className={styles.card}><h3>{result.status==='observed'?'Recent order sample':'Source unavailable'}</h3><p>{result.note}</p>{result.status==='observed'&&<><p>{result.orders} orders · {result.lines.length} item lines · {new Date(result.observedAt).toLocaleString('en-US',{timeZone:'Pacific/Honolulu'})} HST</p>{(result.moreOrders||result.truncatedItems)&&<p>More records exist outside this sample; this is not a complete inventory report.</p>}<ul>{result.lines.map(line=><li key={line.orderId+':'+line.lineId}>{line.title} · {line.sku||'SKU missing — needs mapping'} · quantity {line.quantity} · {line.orderStatus}</li>)}</ul></>}</article>}</div>
 <p>Setup requires owner-bound, server-side read-only credentials with the read:orders permission. Never enter a token into this dashboard.</p></section>
}
