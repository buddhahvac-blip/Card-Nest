import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {reserveReasoningAttempt,finishReasoningAttempt} from '../lib/nest-mind-reasoning-admission';
import type {ActivityQuery} from '../lib/nest-mind-activity';
test('real PostgreSQL: owner pause, daily cap shared across owners, audit and expired trial',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE nest_mind_app; CREATE SCHEMA nest_mind_pilot; CREATE TABLE nest_mind_pilot.controls(owner_id text PRIMARY KEY,paused boolean NOT NULL); INSERT INTO nest_mind_pilot.controls VALUES('a',false),('b',false),('c',true)");
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/011_reasoning_admission.sql',import.meta.url),'utf8'));
  const q:ActivityQuery=async(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  assert.equal(await reserveReasoningAttempt(q,'missing',randomUUID()),false);
  assert.equal(await reserveReasoningAttempt(q,'c',randomUUID()),false);
  const id=randomUUID();assert.equal(await reserveReasoningAttempt(q,'a',id),true);
  await finishReasoningAttempt(q,'a',id,'deterministic-only');
  await assert.rejects(()=>finishReasoningAttempt(q,'a',id,'ai-prioritized'));
  for(let i=0;i<9;i++)assert.equal(await reserveReasoningAttempt(q,'b',randomUUID()),true);
  assert.equal(await reserveReasoningAttempt(q,'a',randomUUID()),false);
  assert.equal(Number((await q('SELECT count(*) AS n FROM nest_mind_pilot.reasoning_attempts',[])).rows[0].n),10);
  await db.exec("UPDATE nest_mind_pilot.reasoning_budget SET review_day=review_day-1");
  assert.equal(await reserveReasoningAttempt(q,'a',randomUUID()),true);
  await db.exec("UPDATE nest_mind_pilot.reasoning_budget SET started_at=now()-interval '31 days',review_day=review_day-1");
  assert.equal(await reserveReasoningAttempt(q,'a',randomUUID()),false);
 }finally{await db.close()}
});
