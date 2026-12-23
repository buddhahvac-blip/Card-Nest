import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {enqueueAnalysisJob,listAnalysisJobs,runAnalysisBatch} from '../lib/nest-mind-analysis-worker';
import type {ActivityQuery} from '../lib/nest-mind-activity';
const job={workflow:'profitability',quote:{revenueCents:10000,productCostCents:6000,inboundFreightCents:500,outboundFulfillmentCents:500,feesCents:500,acquisitionCostCents:200,otherVariableCostCents:300,costsConfirmed:true}};
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'];
test('real local PostgreSQL: owner-gated admission, replay, isolated listing, processing, invalid jobs, pause and atomic redacted completion',async()=>{
 const db=new PGlite();
 try{
  for(const p of ['001_activity.sql','002_task_foundation.sql'])await db.exec(readFileSync(new URL('../db/nest-mind-pilot/'+p,import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('../docs/nest-mind/execution-jobs.sql',import.meta.url),'utf8'));
  const q:ActivityQuery=async(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  assert.equal(await enqueueAnalysisJob(q,'owner-a',ids[0],job),null);
  await db.exec("INSERT INTO nest_mind_pilot.controls(owner_id,paused) VALUES('owner-a',false),('owner-b',false),('owner-c',true)");
  assert.equal((await enqueueAnalysisJob(q,'owner-a',ids[0],job))?.status,'pending');
  assert.equal((await enqueueAnalysisJob(q,'owner-a',ids[0],job))?.duplicate,true);
  assert.equal(await enqueueAnalysisJob(q,'owner-a',ids[0],{...job,quote:{...job.quote,productCostCents:6001}}),null);
  assert.equal((await listAnalysisJobs(q,'owner-a')).length,1);
  assert.equal((await listAnalysisJobs(q,'owner-b')).length,0);
  assert.equal((await enqueueAnalysisJob(q,'owner-b',ids[2],job))?.status,'pending');
  assert.equal(await enqueueAnalysisJob(q,'owner-c',ids[3],job),null);
  await q("INSERT INTO nest_mind_pilot.execution_jobs(owner_id,request_id,workflow,payload) VALUES($1,$2,'profitability','{}'::jsonb)",['owner-a',ids[1]]);
  const r=await runAnalysisBatch(q,'owner-a');assert.equal(r.completed,1);assert.equal(r.invalid,1);assert.equal(r.canSpend,false);assert.equal(r.canSend,false);
  assert.equal((await runAnalysisBatch(q,'owner-a')).selected,0);
  assert.equal((await enqueueAnalysisJob(q,'owner-a',ids[0],job))?.status,'completed');
  const history=await q("SELECT workflow,outcome,margin_bps FROM nest_mind_pilot.runs WHERE owner_id='owner-a'",[]);
  assert.equal(history.rows.length,1);assert.equal(history.rows[0].outcome,'owner-review');assert.equal(Number(history.rows[0].margin_bps),2000);
  const jobs=await q("SELECT status,payload FROM nest_mind_pilot.execution_jobs WHERE owner_id='owner-a' ORDER BY request_id",[]);
  assert.deepEqual(jobs.rows.map(r=>r.status),['completed','invalid']);assert.deepEqual(jobs.rows.map(r=>r.payload),[{},{}]);
  assert.equal((await q("SELECT count(*)::int AS n FROM nest_mind_pilot.events",[])).rows[0].n,1);
  await q("UPDATE nest_mind_pilot.controls SET paused=true WHERE owner_id='owner-b'",[]);
  assert.equal((await runAnalysisBatch(q,null)).selected,0);
  assert.equal((await listAnalysisJobs(q,'owner-b'))[0].status,'pending');
 }finally{await db.close()}
});
