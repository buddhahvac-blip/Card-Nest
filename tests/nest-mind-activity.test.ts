import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {activityConnection,writeCompletedRun,listCompletedRuns,marginSummary,type ActivityQuery} from '../lib/nest-mind-activity';
import {reviewCommerceQuote} from '../lib/nest-mind-commerce';
const summary=marginSummary(reviewCommerceQuote({revenueCents:10000,productCostCents:6000,inboundFreightCents:500,outboundFulfillmentCents:500,feesCents:500,acquisitionCostCents:200,otherVariableCostCents:300,costsConfirmed:true}));
test('only explicitly pinned, separate Neon preview endpoint is allowed',()=>{
 const env={VERCEL_ENV:'preview',NEST_MIND_ACTIVITY_ENABLED:'true',NEST_MIND_ACTIVITY_DATABASE_URL:'postgresql://pilot:fake@ep-pilot-pooler.us-east-2.aws.neon.tech/db',NEST_MIND_ACTIVITY_EXPECTED_HOST:'ep-pilot-pooler.us-east-2.aws.neon.tech',DATABASE_URL:'postgresql://main:fake@ep-main.us-east-2.aws.neon.tech/db'};
 assert.match(activityConnection(env)??'',/sslmode=verify-full/);
 assert.equal(activityConnection({...env,VERCEL_ENV:'production'}),null);
 assert.equal(activityConnection({...env,DATABASE_URL:'postgresql://main:fake@ep-pilot.us-east-2.aws.neon.tech/db'}),null);
 assert.equal(activityConnection({...env,NEST_MIND_ACTIVITY_EXPECTED_HOST:'wrong'}),null);
 assert.equal(activityConnection({...env,NEST_MIND_ACTIVITY_ENABLED:'false'}),null);
 assert.equal(activityConnection({...env,DATABASE_URL:undefined}),null);
 const isolated={...env,DATABASE_URL:undefined,NEST_MIND_ISOLATED_ONLY:'true',VERCEL_GIT_COMMIT_REF:'nest-mind-commerce-pilot'};
 assert.ok(activityConnection(isolated));
 assert.equal(activityConnection({...isolated,VERCEL_GIT_COMMIT_REF:'main'}),null);
 assert.equal(activityConnection({...isolated,VERCEL_ENV:'production'}),null);
 assert.equal(activityConnection({...isolated,DATABASE_URL:env.DATABASE_URL}),null);
});
test('real PostgreSQL schema, atomic completion, duplicate protection, owner-scoped redacted history',async()=>{
 const db=new PGlite();try{
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/001_activity.sql',import.meta.url),'utf8'));
  const q:ActivityQuery=async(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  const id='11111111-1111-4111-8111-111111111111';
  assert.equal(await writeCompletedRun(q,'owner-a',id,summary),'saved');
  assert.equal(await writeCompletedRun(q,'owner-a',id,summary),'duplicate');
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM nest_mind_pilot.events')).rows[0].count,1);
  assert.equal((await listCompletedRuns(q,'owner-b')).length,0);
  const history=await listCompletedRuns(q,'owner-a');assert.equal(history.length,1);assert.equal(history[0].outcome,'owner-review');assert.equal(history[0].marginBps,2000);
  await assert.rejects(writeCompletedRun(q,'owner-a','22222222-2222-4222-8222-222222222222',{...summary,outcome:'fake'}));
  assert.equal((await listCompletedRuns(q,'owner-a')).length,1);
 }finally{await db.close()}
});
