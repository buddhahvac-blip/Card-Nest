'use client';
import {useState} from 'react';
import type {ActivityResult} from '@/lib/nest-mind-activity';
import styles from './pilot.module.css';
type History={status:'connected'|'disabled'|'unavailable';runs:ActivityResult[]};
const labels:Record<string,string>={'owner-review':'Eligible for review','below-target':'Below margin target','needs-evidence':'Evidence incomplete','eligible-offer':'Eligible offer','no-eligible-offer':'No eligible offer'};
export default function ActivityHistory(){
 const [history,setHistory]=useState<History|null>(null),[working,setWorking]=useState(false),[error,setError]=useState('');
 async function refresh(){setWorking(true);setError('');try{const r=await fetch('/api/admin/nest-mind-commerce/activity',{cache:'no-store'});if(!r.ok)throw new Error('Activity unavailable');setHistory(await r.json())}catch{setError('Activity unavailable. Please retry.')}finally{setWorking(false)}}
 return <section className={styles.review} aria-labelledby="activity"><h2 id="activity">Verified activity</h2><p>Recent completed reviews from the isolated pilot database. No simulated agent runs.</p><button onClick={refresh} disabled={working}>{working?'Loading…':'Refresh activity'}</button><div aria-live="polite">{error&&<p role="alert" className={styles.error}>{error}</p>}{history&&<p>{history.status==='disabled'?'Not connected — reviews are not being saved.':history.status==='unavailable'?'Activity database unavailable — reviews may not be saved.':history.runs.length?'Latest completed reviews':'Connected — no saved reviews yet.'}</p>}{history?.runs.map(run=><article key={run.requestId} className={styles.card}><h3>{run.workflow==='supplier'?'Supplier comparison':'Profitability review'}</h3><p>{labels[run.outcome]??run.outcome} · {new Date(run.completedAt).toLocaleString()} · {run.eligibleCount} of {run.offerCount} eligible{run.marginBps!==null?' · '+(run.marginBps/100).toFixed(2)+'% margin':''}</p></article>)}</div></section>
}
