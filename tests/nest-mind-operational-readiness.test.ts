import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {operationalReadiness,readOperationalSnapshot} from '../lib/nest-mind-operational-readiness';
import type {ActivityQuery} from '../lib/nest-mind-activity';

test('operational snapshot reads real SQL, scopes receipts, excludes stale and future evidence, never authorizes actions',async()=>{
 const db=new PGlite();
 const now='2026-12-23T22:00:00Z';
 try{
  await db.exec(`CREATE SCHEMA nest_mind_pilot;
   CREATE TABLE nest_mind_pilot.reasoning_attempts(owner_id text,outcome text,started_at timestamptz,finished_at timestamptz);
   CREATE TABLE nest_mind_pilot.execution_jobs(owner_id text,status text,completed_at timestamptz);
   CREATE TABLE nest_mind_pilot.supplier_opportunities(shipping_cost_cents integer);
   CREATE TABLE nest_mind_pilot.verified_deal_inputs(identity_verified boolean,quote_verified boolean,resale_verified boolean,costs_confirmed boolean,observed_at timestamptz);
   CREATE TABLE nest_mind_pilot.marketing_scenarios(evidence_verified boolean,costs_confirmed boolean,observed_at timestamptz);
   CREATE TABLE nest_mind_pilot.customer_lead_evidence(source_verified boolean,contact_permitted boolean,relevant boolean,observed_at timestamptz);
   CREATE TABLE nest_mind_pilot.feed_status(status text,source_as_of timestamptz);
   CREATE TABLE nest_mind_pilot.commerce_capital_policy(singleton boolean,policy_verified boolean,available_cents bigint);
   CREATE TABLE nest_mind_pilot.marketing_capital_policy(singleton boolean,verified boolean,available_cents bigint);
   CREATE TABLE nest_mind_pilot.planned_allocations(custody_status text,proposed_units integer);
   INSERT INTO nest_mind_pilot.reasoning_attempts VALUES
    ('owner','ai-prioritized','2026-12-23T20:00Z','2026-12-23T20:01Z'),('other','ai-prioritized','2026-12-23T21:00Z','2026-12-23T21:01Z'),
    ('owner','deterministic-only','2026-12-23T20:02Z','2026-12-23T20:03Z'),('owner','reserved','2026-12-23T20:04Z',NULL),
    ('owner','ai-prioritized','2026-12-24T20:00Z','2026-12-24T20:01Z');
   INSERT INTO nest_mind_pilot.execution_jobs VALUES ('owner','completed','2026-12-23T21:00Z'),('other','completed','2026-12-23T21:00Z'),('owner','pending',NULL);
   INSERT INTO nest_mind_pilot.supplier_opportunities VALUES(NULL),(500);
   INSERT INTO nest_mind_pilot.verified_deal_inputs VALUES(true,true,true,true,'2026-12-23T20:00Z'),(true,true,true,true,'2026-12-22T01:00Z'),(true,true,true,false,'2026-12-23T20:00Z'),(true,true,true,true,'2026-12-24T20:00Z');
   INSERT INTO nest_mind_pilot.marketing_scenarios VALUES(true,true,'2026-12-23T20:00Z'),(true,false,'2026-12-23T20:00Z');
   INSERT INTO nest_mind_pilot.customer_lead_evidence VALUES(true,true,true,'2026-12-23T20:00Z'),(true,false,true,'2026-12-23T20:00Z'),(true,true,true,'2026-12-24T20:00Z');
   INSERT INTO nest_mind_pilot.feed_status VALUES('observed','2026-12-23T20:00Z'),('blocked','2026-12-23T20:00Z'),('observed','2026-12-24T20:00Z');
   INSERT INTO nest_mind_pilot.commerce_capital_policy VALUES(true,true,0);
   INSERT INTO nest_mind_pilot.marketing_capital_policy VALUES(true,false,1000);
   INSERT INTO nest_mind_pilot.planned_allocations VALUES('unconfirmed',12),('confirmed',9);`);
  const q:ActivityQuery=(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  const report=await operationalReadiness(q,'owner',now);
  assert.equal(report.execution.successes,1);assert.equal(report.execution.lastSuccess,'2026-12-23T20:01:00.000Z');
  assert.equal(report.execution.fallbacks,1);assert.equal(report.execution.unresolved,1);assert.equal(report.execution.completedJobs,1);
  assert.deepEqual(report.procurement.deals,{current:1,total:4});assert.equal(report.procurement.missingFreight,1);
  assert.equal(report.procurement.budgetConfigured,false);assert.equal(report.marketing.budgetConfigured,false);
  assert.deepEqual(report.marketing.scenarios,{current:1,total:2});assert.deepEqual(report.customers,{current:1,total:3});
  assert.deepEqual(report.feeds,{current:1,total:3});assert.equal(report.unconfirmedUnits,12);
  assert.equal(report.canSpend,false);assert.equal(report.canExecute,false);assert.equal(report.canSend,false);
  const other=await operationalReadiness(q,'other',now);assert.equal(other.execution.successes,1);assert.equal(other.execution.fallbacks,0);
  const missing=await operationalReadiness(q,'unknown',now);assert.equal(missing.execution.successes,0);assert.equal(missing.execution.lastSuccess,null);assert.equal(missing.execution.completedJobs,0);
 }finally{await db.close()}
});
test('operational snapshot rejects malformed database receipts and missing scope',async()=>{
 assert.throws(()=>readOperationalSnapshot({successes:-1},'2026-12-23T22:00:00Z'));
 assert.throws(()=>readOperationalSnapshot({successes:1,last_success:null},'2026-12-23T22:00:00Z'));
 const q:ActivityQuery=async()=>{throw new Error('must not query')};
 await assert.rejects(()=>operationalReadiness(q,'','2026-12-23T22:00:00Z'),/Missing readiness scope/);
 await assert.rejects(()=>operationalReadiness(async()=>({rows:[]}), 'owner','2026-12-23T22:00:00Z'),/snapshot unavailable/);
});
