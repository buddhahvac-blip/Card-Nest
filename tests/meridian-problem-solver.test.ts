import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {createProblemSolverHandlers} from '../lib/meridian-problem-solver-api';
import {computeProjectedMargin,createPrivateProblemQueue} from '../lib/meridian-problem-queue.mjs';
import type {ActivityQuery} from '../lib/nest-mind-activity';
const t=Date.parse('2026-12-31T10:00:00.000Z'),stamp=(n:number)=>new Date(n).toISOString();
const costs={stockQuantity:10,supplierUnitCents:6000,directFreightCents:500,purchaseTaxAndOtherCents:200,paymentFixedFeeCents:30,paymentFeeBps:300};
const url='https://pilot.invalid/api/admin/nest-mind-commerce/problem-solver';
const make=(payload:unknown,origin='https://pilot.invalid')=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(payload)});
const scope={intent:'compare-supplier-offers',sku:'OP17',productId:111,destinationRegion:'HI',quantity:2,supplierId:null};
const margin={...scope,intent:'diagnose-margin',supplierId:'eligible'};
test('order-level freight and fee rounding are deterministic, exact 20% floor',()=>{
 const v=computeProjectedMargin(costs,2,10000);assert.equal(v.allVariableCostsCents,13330);assert.equal(v.contributionCents,6670);
 assert.equal(v.marginBps,3335);assert.equal(v.basis,'market-reference-not-a-sale');
 assert.equal(computeProjectedMargin(costs,2,v.minimumUnitPriceCents).meets20Percent,true);
 assert.equal(computeProjectedMargin(costs,2,v.minimumUnitPriceCents-1).meets20Percent,false);
 assert.throws(()=>computeProjectedMargin({...costs,directFreightCents:null},2,10000),/Incomplete/);
});
test('owner-only API through actual isolated migrations: exact approval, immutable artifact, no generic AI worker claim',async()=>{
 const db=new PGlite();await db.waitReady;
 let current:null|{userId:string;verified:boolean}={userId:'a',verified:true},n=t;
 const query:ActivityQuery=async(s,p)=>({rows:(await db.query(s,p)).rows as Record<string,unknown>[]});
 const txn=async<T,>(fn:(q:ActivityQuery)=>Promise<T>)=>db.transaction(async tx=>{
  await tx.exec('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
  return fn(async(s,p)=>({rows:(await tx.query(s,p)).rows as Record<string,unknown>[]}));
 });
 const handler=createProblemSolverHandlers({owner:async()=>current,query:()=>query,txn:()=>txn,allow:async()=>true,clock:()=>n});
 const hub=createPrivateProblemQueue({txn,clock:()=>n});
 const q=(s:string,p:unknown[]=[])=>db.query<Record<string,unknown>>(s,p);
 const call=async(p:unknown,origin?:string)=>{const r=await handler.POST(make(p,origin));return {status:r.status,data:await r.json()}};
 try{
  await db.exec("CREATE ROLE nest_mind_app; CREATE ROLE nest_mind_alert_device; CREATE SCHEMA nest_mind_pilot; GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app; CREATE TABLE nest_mind_pilot.controls(owner_id text PRIMARY KEY,paused boolean NOT NULL); INSERT INTO nest_mind_pilot.controls VALUES ('a',false),('b',false);");
  for(const f of ['013_pricing_review_snapshots.sql','014_supplier_direct_evidence.sql','016_owner_alerts.sql','018_local_assistant.sql','019_problem_solver.sql'])
    await db.exec(await readFile('db/nest-mind-pilot/'+f,'utf8'));
  const p=(o:string,key:string,when=t-100)=>q('INSERT INTO nest_mind_pilot.pricing_review_snapshots(owner_id,snapshot_key,feed_updated_at,catalog_observed_at,status,payload) VALUES($1,$2,$3,$3,$4,$5::jsonb)',
   [o,key,stamp(when),'DAILY_REVIEW_READY',JSON.stringify({version:1,status:'DAILY_REVIEW_READY',feedUpdatedAt:stamp(when),catalogObservedAt:stamp(when),unretrievedFiles:0,
    rows:[{sku:'OP17',name:'Synthetic exact product',game:'One Piece',language:'English',productType:'booster-box',productId:111,
     websiteSuggestedShelfCents:10000,websiteDealerEstimateCents:null,marketReferenceCents:10000,marketSourceUrl:'https://tcgcsv.com/tcgplayer/68/123/prices',disposition:'HOLD_VERIFIED_WHOLESALE_AND_COSTS'}],discovery:[]})]);
  const program=(o:string,s:string,account='approved',direct='confirmed',when=t-100,key='a'.repeat(64))=>q('INSERT INTO nest_mind_pilot.supplier_direct_program_evidence(owner_id,supplier_id,evidence_key,supplier_name,observed_at,source_url,account_status,direct_status,offer_access,image_status,evidence_summary,next_step) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
   [o,s,key,s+' display name',stamp(when),'https://fixture.invalid',account,direct,'manual-quote','verified','synthetic private note not sent to model','next']);
  const offer=(o:string,s:string,key='s1',region='HI',decision='REVIEW_ELIGIBLE',c:unknown=costs)=>q('INSERT INTO nest_mind_pilot.supplier_direct_offer_reviews(owner_id,request_id,supplier_id,sku,product_id,market_snapshot_key,quote_reference_hash,destination_region,quantity,observed_at,expires_at,decision,reasons,reviewed_costs) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb)',
   [o,randomUUID(),s,'OP17',111,key,'b'.repeat(64),region,2,stamp(t-10),stamp(t+3600000),decision,JSON.stringify(decision==='HELD'?['HELD_FIXTURE']:[]),JSON.stringify(c)]);
  await p('a','s1');await p('b','s2');
  await program('a','eligible');await program('a','pending','pending','advertised');await program('a','held');await program('a','wrong-region');await program('b','private-other');
  await offer('a','eligible');await offer('a','held','s1','HI','HELD');await offer('a','wrong-region','s1','CA');await offer('b','private-other','s2');
  const workerHash=createHash('sha256').update('synthetic').digest('hex');
  await q("INSERT INTO nest_mind_pilot.assistant_workers(owner_id,worker_hash) VALUES('a',$1)",[workerHash]);
  const alert=randomUUID();await q("INSERT INTO nest_mind_pilot.owner_alerts(owner_id,alert_id,evidence_key,category,priority,title,summary) VALUES('a',$1,$2,'supplier','important','Synthetic supplier alert','No real data')",[alert,'c'.repeat(64)]);
  const basePrograms=(await q('SELECT count(*)::int AS n FROM nest_mind_pilot.supplier_direct_program_evidence')).rows[0];
  const baseOffers=(await q('SELECT count(*)::int AS n FROM nest_mind_pilot.supplier_direct_offer_reviews')).rows[0];
  await db.exec("SET ROLE nest_mind_app");
  current=null;assert.equal((await handler.GET()).status,403);assert.equal((await call({action:'propose',requestId:randomUUID(),scope})).status,403);
  current={userId:'a',verified:false};assert.equal((await handler.GET()).status,403);
  current={userId:'a',verified:true};const opts=await(await handler.GET()).json();
  assert.equal(opts.products[0].sku,'OP17');assert.equal(opts.history.length,0);assert.ok(!JSON.stringify(opts).includes('private-other'));
  assert.equal((await call({action:'propose',requestId:randomUUID(),scope,ownerId:'b'})).status,400);
  assert.equal((await call({action:'propose',requestId:randomUUID(),scope},'https://untrusted.invalid')).status,403);
  assert.equal((await call({action:'propose',requestId:randomUUID(),scope:{...scope,intent:'send-email'}})).status,400);
  const requestId=randomUUID(),proposal=await call({action:'propose',requestId,scope});
  assert.equal(proposal.status,200);const d=proposal.data.proposalDigest;assert.equal(proposal.data.preview.candidates[0].supplierId,'eligible');
  assert.equal(proposal.data.preview.candidates[0].calculation.marginBps,3335);
  assert.equal(proposal.data.preview.candidates.find((c:{supplierId:string})=>c.supplierId==='pending').decision,'HELD');
  assert.equal(proposal.data.preview.candidates.find((c:{supplierId:string})=>c.supplierId==='held').calculation,null);
  assert.ok(!JSON.stringify(proposal).includes('private-other'));assert.ok(!JSON.stringify(proposal).includes('synthetic private note'));
  assert.equal((await call({action:'resume',requestId,proposalDigest:d})).status,409);
  assert.equal((await call({action:'approve',requestId,proposalDigest:'f'.repeat(64),approved:true})).status,409);
  current={userId:'b',verified:true};
  assert.equal((await call({action:'approve',requestId,proposalDigest:d,approved:true})).status,409);
  assert.equal((await(await handler.GET()).json()).history.length,0);current={userId:'a',verified:true};
  // Queue only (simulate interruption after approval). Generic worker cannot see it.
  assert.equal((await hub.approve({ownerId:'a',requestId,proposalDigest:d,approved:true})).status,'queued');
  await db.exec('RESET ROLE;SET ROLE meridian_assistant_worker');
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_claim($1)',[workerHash])).rows.length,0);
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.assistant_problem_approvals'));
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.assistant_problem_artifacts'));
  await db.exec('RESET ROLE;SET ROLE nest_mind_app');
  const completed=await call({action:'resume',requestId,proposalDigest:d});assert.equal(completed.status,200);assert.equal(completed.data.status,'completed');
  assert.equal(completed.data.artifact.externalActionsExecuted,false);assert.equal(completed.data.artifact.unresolvedBusinessAction,true);
  const repeated=await call({action:'approve',requestId,proposalDigest:d,approved:true});assert.equal(repeated.data.idempotent,true);
  assert.deepEqual(repeated.data.artifact,completed.data.artifact);
  assert.equal((await(await handler.GET()).json()).history[0].status,'completed');
  await assert.rejects(q('UPDATE nest_mind_pilot.assistant_problem_artifacts SET artifact=$1::jsonb WHERE owner_id=$2',['{}','a']));
  await assert.rejects(q('DELETE FROM nest_mind_pilot.assistant_problem_artifacts WHERE owner_id=$1',['a']));
  // General investigation never requires a product, market quote, region, or quantity.
  const general={intent:'investigate-supplier',supplierId:'pending',sku:null,productId:null,destinationRegion:null,quantity:null};
  assert.equal((await call({action:'propose',requestId:randomUUID(),scope:{...general,sku:'OP17'}})).status,400);
  const generalId=randomUUID(),generalProposal=await call({action:'propose',requestId:generalId,scope:general});
  assert.equal(generalProposal.status,200);
  const g=generalProposal.data.preview;
  assert.equal(g.scope.sku,null);assert.equal(g.marketReference,null);assert.equal(g.candidates.length,1);
  assert.equal(g.candidates[0].supplierId,'pending');assert.equal(g.candidates[0].calculation,null);
  assert.equal(g.candidates[0].programSummary,'synthetic private note not sent to model');
  assert.equal(g.candidates[0].nextStep,'next');
  assert.ok(g.candidates[0].reasons.includes('ACCOUNT_APPROVAL_NOT_CONFIRMED'));
  assert.equal(g.canPurchase,false);assert.equal(g.canContact,false);
  const gResult=await call({action:'approve',requestId:generalId,proposalDigest:generalProposal.data.proposalDigest,approved:true});
  assert.equal(gResult.data.status,'completed');assert.equal(gResult.data.artifact.report.scope.intent,'investigate-supplier');
  assert.equal(gResult.data.artifact.externalActionsExecuted,false);
  // Revoked supplier after exact approval: blocked; no report false-positive.
  const r2=randomUUID(),p2=await call({action:'propose',requestId:r2,scope:margin});
  assert.equal((await hub.approve({ownerId:'a',requestId:r2,proposalDigest:p2.data.proposalDigest,approved:true})).status,'queued');
  await db.exec('RESET ROLE');await program('a','eligible','blocked','not-supported',t,'d'.repeat(64));
  await db.exec('SET ROLE nest_mind_app');
  const stale=await call({action:'resume',requestId:r2,proposalDigest:p2.data.proposalDigest});
  assert.equal(stale.status,200);assert.equal(stale.data.status,'blocked');assert.equal(stale.data.artifact.reason,'EVIDENCE_CHANGED_REVIEW_AGAIN');
  const r3=randomUUID(),p3=await call({action:'propose',requestId:r3,scope:margin});assert.equal(p3.data.preview.decision,'HELD');
  await db.exec('RESET ROLE');await q("UPDATE nest_mind_pilot.controls SET paused=true WHERE owner_id='a'");
  await db.exec('SET ROLE nest_mind_app');assert.equal((await call({action:'approve',requestId:r3,proposalDigest:p3.data.proposalDigest,approved:true})).status,409);
  await db.exec('RESET ROLE');await q("UPDATE nest_mind_pilot.controls SET paused=false WHERE owner_id='a'");
  await db.exec('SET ROLE nest_mind_app');
  n+=901000;assert.equal((await call({action:'approve',requestId:r3,proposalDigest:p3.data.proposalDigest,approved:true})).status,409);
  await db.exec('RESET ROLE');
  assert.equal((await q('SELECT count(*)::int AS n FROM nest_mind_pilot.assistant_jobs')).rows[0].n,0);
  assert.equal((await q('SELECT count(*)::int AS n FROM nest_mind_pilot.assistant_problem_artifacts WHERE owner_id=$1 AND request_id=$2',['a',requestId])).rows[0].n,1);
  assert.equal((await q('SELECT reviewed_at FROM nest_mind_pilot.owner_alerts WHERE owner_id=$1 AND alert_id=$2',['a',alert])).rows[0].reviewed_at,null);
  assert.equal((await q('SELECT count(*)::int AS n FROM nest_mind_pilot.supplier_direct_program_evidence')).rows[0].n,(basePrograms.n as number)+1); // only fixture status change
  assert.equal((await q('SELECT count(*)::int AS n FROM nest_mind_pilot.supplier_direct_offer_reviews')).rows[0].n,baseOffers.n);
 }finally{await db.close()}
});
