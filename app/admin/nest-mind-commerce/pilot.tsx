'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {LayoutDashboard,Bot,PackageSearch,Calculator,History,Radar,ShieldCheck,Target,ListChecks,ChevronRight,ArrowUpRight,Activity,ChartNoAxesCombined} from 'lucide-react';
import {COMMERCE_AGENTS,COST_FIELDS,type QuoteReview,type CommerceQuote} from '@/lib/nest-mind-commerce';
import styles from './pilot.module.css';
import SupplierCompare from './supplier-compare';
import SupplierInboxReview from './supplier-inbox-review';
import SupplierDirectReview from './supplier-direct-review';
import BusinessLedger from './business-ledger';
import OwnerAlerts from './owner-alerts';
import AssistantPanel from './assistant-panel';
import PricingReview from './pricing-review';
import OperationsReview from './operations-review';
import ActivityHistory from './activity-history';
import EvidenceReviewPanel from './evidence-review';
import OperationalReadiness from './operational-readiness';
import AnalysisQueue from './analysis-queue';
import InventoryQuickAdd from './inventory-quick-add';
import PublicResearch from './public-research';
import WhatnotObservation from './whatnot-observation';
import {submitAnalysis,type AnalysisRequest} from './analysis-submit';
import type {AuditStatus} from '@/lib/nest-mind-activity';

const tabs=[{id:'overview',label:'Overview',short:'Overview',icon:LayoutDashboard},{id:'assistant',label:'Ask Meridian',short:'Assistant',icon:Bot},{id:'alerts',label:'Owner alerts',short:'Alerts',icon:Activity},{id:'agents',label:'AI agents',short:'Agents',icon:Bot},{id:'suppliers',label:'Suppliers',short:'Suppliers',icon:PackageSearch},{id:'pricing',label:'Pricing review',short:'Pricing',icon:ChartNoAxesCombined},{id:'records',label:'Finance and inventory',short:'Records',icon:ListChecks},{id:'profit',label:'Profit check',short:'Profit',icon:Calculator},{id:'activity',label:'Activity log',short:'Activity',icon:History}] as const;
const quickActions=[
 {id:'assistant',title:'Ask Meridian',description:'Queue a private business task for your local computer.',icon:Bot},
 {id:'alerts',title:'Owner alerts',description:'Review important recommendations and connect your phone.',icon:Activity},
 {id:'agents',title:'Organize work',description:'Prioritize tasks with the Operations Manager.',icon:ListChecks},
 {id:'suppliers',title:'Compare suppliers',description:'Review landed costs and eligible offers.',icon:PackageSearch},
 {id:'pricing',title:'Review market prices',description:'Compare market evidence and wholesale candidates.',icon:ChartNoAxesCombined},
 {id:'records',title:'Finance & inventory',description:'Review reported sales, physical counts and growth signals.',icon:ListChecks},
 {id:'profit',title:'Check a deal',description:'Evaluate contribution margin before committing.',icon:Calculator},
 {id:'activity',title:'Review activity',description:'Inspect completed reviews and connection status.',icon:Activity}
] as const;
type Section=typeof tabs[number]['id'];
const fields=[['revenueCents','Expected sale revenue (excluding pass-through tax)'],['productCostCents','Product acquisition'],['inboundFreightCents','Inbound shipping / landed costs'],['outboundFulfillmentCents','Outbound shipping & packaging'],['feesCents','Payment / platform fees'],['acquisitionCostCents','Customer acquisition expense'],['otherVariableCostCents','Other variable costs']] as const;
const status={ 'not-connected':'Not connected', 'manual-ready':'Manual review ready', planned:'Planned', 'foundation-ready':'Foundation built'} as const;
const dollars=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const captions={ 'needs-evidence':'Cost evidence incomplete', 'below-target':'Below margin target', 'owner-review':'Eligible for owner review'};
function cents(value:string){if(!/^\d{1,7}(\.\d{1,2})?$/.test(value))throw new Error('Enter a valid dollar amount for every field, including zero where applicable.');const [whole,decimal='']=value.split('.');return Number(whole)*100+Number((decimal+'00').slice(0,2));}

export default function CommercePilot(){
 const [section,setSection]=useState<Section>('overview');
 useEffect(()=>{if(new URLSearchParams(window.location.search).has('assistantAlert'))setSection('assistant')},[]);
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
  <header className={styles.header}>
   <div className={styles.brandGroup}><span className={styles.brandMark}><Radar aria-hidden="true"/></span><div><p className={styles.eyebrow}>NestRune / Owner tools</p><h1>Meridian</h1><p className={styles.subtitle}>Commerce command center</p></div></div>
   <span className={styles.badge}><ShieldCheck aria-hidden="true"/>Private pilot</span>
  </header>
  <nav className={styles.tabs} aria-label="Meridian sections">{tabs.map(tab=><button key={tab.id} type="button" aria-label={tab.label} aria-pressed={section===tab.id} onClick={()=>selectSection(tab.id)}><tab.icon aria-hidden="true"/><span>{tab.short}</span></button>)}</nav>
  <aside className={styles.colorGuide} aria-label="Status color guide"><strong>Color guide</strong><span className={styles.statusChip} data-state="ready">Green · approve / ready</span><span className={styles.statusChip} data-state="hold">Amber · waiting / review</span><span className={styles.statusChip} data-state="urgent">Red · important / blocked</span><span className={styles.statusChip} data-state="info">Blue · investigate / info</span></aside>
  <div className={styles.panel} hidden={section!=='overview'}>
   <div className={styles.sectionIntro}><div><h2>Business overview</h2><p>Review readiness and opportunities before taking action.</p></div></div>
   <div className={styles.summaryGrid}>
    <article className={styles.card+' '+styles.metricCard}><div className={styles.metricHead}><span>Manual review agents</span><Bot aria-hidden="true"/></div><strong className={styles.largeMetric}>{manualCount} / {COMMERCE_AGENTS.length}</strong><div className={styles.progressTrack} role="progressbar" aria-label="Agents available for manual review" aria-valuemin={0} aria-valuemax={COMMERCE_AGENTS.length} aria-valuenow={manualCount}><span style={{width:`${manualCount/COMMERCE_AGENTS.length*100}%`}}/></div><p>Not an autonomy measurement.</p></article>
    <article className={styles.card+' '+styles.metricCard}><div className={styles.metricHead}><span>Contribution margin target</span><Target aria-hidden="true"/></div><strong className={styles.largeMetric}>20%</strong><p>After variable costs. Target, not measured profit.</p></article>
   </div>
   <EvidenceReviewPanel/>
   <OperationalReadiness/>
   <div className={styles.sectionIntro}><div><h2>Commerce tools</h2><p>Open a workspace to review or organize operations.</p></div></div>
   <div className={styles.actions}>{quickActions.map(action=><button key={action.id} type="button" onClick={()=>selectSection(action.id)}><span className={styles.actionIcon}><action.icon aria-hidden="true"/></span><span className={styles.actionText}><strong>{action.title}</strong><span>{action.description}</span></span><ChevronRight aria-hidden="true"/></button>)}</div>
   <section className={styles.reviewOnly}><ShieldCheck aria-hidden="true"/><div><h3>Guardian safeguards</h3><p>Analysis and recommendations only. No purchases, external messages, or live store changes are enabled.</p></div></section>
   <a className={styles.backLink} href="https://nestrune-owner-feed.vercel.app/">Back to NestRune Owner dashboard <ArrowUpRight size={15} aria-hidden="true"/></a>
  </div>
  <div className={styles.panel} hidden={section!=='agents'}>
  <section aria-labelledby="crew"><h2 id="crew">Meridian Operations Manager</h2><article className={styles.card}><span className={styles.roleStatus}>Foundation built</span><h3>Central work coordination</h3><p>Review tasks are owner-scoped, and a bounded analysis worker exists for supplier and profitability jobs. The command center does not confirm autonomous scheduling or external actions.</p></article><WhatnotObservation/><PublicResearch/><InventoryQuickAdd/><OperationsReview/><AnalysisQueue/><h2>Specialist agent team</h2><div className={styles.grid}>{COMMERCE_AGENTS.map(agent=><article key={agent.id} className={styles.card}><span className={styles.roleStatus} data-state={agent.state}>{status[agent.state]}</span><h3>{agent.name}</h3><p>{agent.purpose}</p></article>)}</div></section></div>
  <div className={styles.panel} hidden={section!=='profit'}><section aria-labelledby="margin" className={styles.review}><div><h2 id="margin">Guardian margin review</h2><p>Enter the total revenue and variable costs for an actual proposed deal. Review only — this does not execute or save an order.</p></div><form onSubmit={evaluate}><fieldset disabled={working}><div className={styles.fields}>{fields.map(([key,label])=><label key={key}>{label}<input inputMode="decimal" required placeholder="0.00" value={values[key]} onChange={e=>{setValues(v=>({...v,[key]:e.target.value}));setConfirmed(false);setQueued('');setResult(null)}}/></label>)}</div><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setQueued('');setResult(null)}}/> I have accounted for and checked every variable cost category.</label><button type="submit" disabled={working}>{working?'Reviewing…':'Review opportunity'}</button><button type="submit" value="queue" disabled={working}>Queue analysis for agent</button></fieldset></form>
  <div aria-live="polite">{queued&&<p>{queued}</p>}{error&&<p role="alert" className={styles.error}>{error}</p>}{result&&<article className={styles.result}><h3>{captions[result.disposition]}</h3><div className={styles.metrics}><div><span>Variable costs</span><strong>{dollars(result.totalCostCents)}</strong></div><div><span>Contribution profit</span><strong>{dollars(result.contributionCents)}</strong></div><div><span>Contribution margin</span><strong>{(result.marginBps/100).toFixed(2)}%</strong></div></div><p>Target: {(result.targetMarginBps/100).toFixed(0)}%. No purchase, approval or transaction was executed. Fixed overhead is not included. Activity: {result.auditStatus}.</p></article>}</div></section></div>
  <div className={styles.panel} hidden={section!=='suppliers'}><SupplierDirectReview active={section==='suppliers'}/><SupplierInboxReview/><SupplierCompare/></div>
  <div className={styles.panel} hidden={section!=='pricing'}><PricingReview/></div>
  <div className={styles.panel} hidden={section!=='assistant'}><AssistantPanel active={section==='assistant'} onNavigate={selectSection}/></div>
  <div className={styles.panel} hidden={section!=='alerts'}><OwnerAlerts/></div>
  <div className={styles.panel} hidden={section!=='records'}><BusinessLedger/></div>
  <div className={styles.panel} hidden={section!=='activity'}><ActivityHistory/></div>
 </main>
}
