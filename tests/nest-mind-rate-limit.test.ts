import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {allowPilotReview} from '../lib/nest-mind-rate-limit';
import type {ActivityQuery} from '../lib/nest-mind-activity';
test('isolated rate limit is owner/action scoped, blocks beyond cap and resets after expiry',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE SCHEMA nest_mind_pilot; CREATE ROLE nest_mind_app; GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app');
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/004_review_rate_limits.sql',import.meta.url),'utf8'));
  const q:ActivityQuery=async(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  await db.exec('SET ROLE nest_mind_app');
  for(let i=0;i<10;i++)assert.equal(await allowPilotReview(q,'a','run'),true);
  assert.equal(await allowPilotReview(q,'a','run'),false);
  assert.equal(await allowPilotReview(q,'b','run'),true);
  assert.equal(await allowPilotReview(q,'a','supplier'),true);
  await db.exec('RESET ROLE');
  await q("UPDATE nest_mind_pilot.review_rate_limits SET expires_at=now()-interval '1 second' WHERE owner_id='a' AND action='run'",[]);
  await db.exec('SET ROLE nest_mind_app');
  assert.equal(await allowPilotReview(q,'a','run'),true);
  assert.equal((await q("SELECT request_count FROM nest_mind_pilot.review_rate_limits WHERE owner_id='a' AND action='run'",[])).rows[0].request_count,1);
  await assert.rejects(q('DELETE FROM nest_mind_pilot.review_rate_limits',[]));
 }finally{await db.close()}
});
