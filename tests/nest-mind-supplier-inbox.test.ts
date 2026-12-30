import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {normalizeSupplierInboxReceipt,ingestSupplierInboxReceipt,supplierInboxOwner,listSupplierInboxEvidence} from '../lib/nest-mind-supplier-inbox';
import type {ActivityQuery} from '../lib/nest-mind-activity';
const now='2026-12-30T12:00:00.000Z';
const url='https://bobateatcg.com/products/pokemon-tcg-destined-rivals-booster-box';
const candidate={messageId:'example-only',sourceUrl:url,quotedAt:'2026-12-29',unitPriceCents:22000,reportedQuantity:1};
const receipt={version:1,executionId:'43',observedAt:now,matchedMessages:1,candidates:[candidate]};
test('quote ingestion normalizes exact approved SKU and hashes message identity',()=>{
 const r=normalizeSupplierInboxReceipt(receipt,now);
 assert.equal(r.candidates[0].sku,'E09');assert.equal(r.candidates[0].unit_price_cents,22000);
 assert.match(r.candidates[0].evidence_ref,/^q_[a-f0-9]{64}$/);assert.ok(!JSON.stringify(r).includes(candidate.messageId));
 assert.throws(()=>normalizeSupplierInboxReceipt({...receipt,candidates:[{...candidate,sourceUrl:'https://unknown.example/product'}]},now));
 assert.throws(()=>normalizeSupplierInboxReceipt({...receipt,candidates:[candidate,candidate]},now));
 assert.throws(()=>normalizeSupplierInboxReceipt({...receipt,matchedMessages:0},now));
 assert.throws(()=>normalizeSupplierInboxReceipt({...receipt,observedAt:'2026-12-28T00:00:00.000Z'},now));
 assert.throws(()=>normalizeSupplierInboxReceipt({...receipt,candidates:[{...candidate,body:'private text'}]},now));
});
test('machine admission rejects production, wrong branch, wrong key and missing opt-in',()=>{
 const secret='test-only-secret-'.repeat(3);const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'nest-mind-commerce-pilot',NEST_MIND_ISOLATED_ONLY:'true',NEST_MIND_SUPPLIER_INGEST_ENABLED:'true',NEST_MIND_SUPPLIER_INGEST_SECRET:secret,NEST_MIND_SUPPLIER_INGEST_OWNER_ID:'owner-a'};
 assert.equal(supplierInboxOwner(env,'Bearer '+secret),'owner-a');
 assert.equal(supplierInboxOwner({...env,VERCEL_ENV:'production'},'Bearer '+secret),null);
 assert.equal(supplierInboxOwner({...env,DATABASE_URL:'postgres://live'},'Bearer '+secret),null);
 assert.equal(supplierInboxOwner({...env,NEST_MIND_SUPPLIER_INGEST_ENABLED:'false'},'Bearer '+secret),null);
 assert.equal(supplierInboxOwner(env,'Bearer wrong'),null);
});
test('real isolated SQL: pause, receipt idempotency, owner separation and review-only tasks',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE ROLE nest_mind_app; CREATE SCHEMA nest_mind_pilot; GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app');
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/002_task_foundation.sql',import.meta.url),'utf8'));
  await db.exec('GRANT SELECT ON nest_mind_pilot.tasks,nest_mind_pilot.controls TO nest_mind_app; GRANT INSERT(owner_id,kind,subject_id,observed_at,source_verified,status) ON nest_mind_pilot.tasks TO nest_mind_app; INSERT INTO nest_mind_pilot.controls(owner_id,paused) VALUES (\'a\',false),(\'b\',false),(\'paused\',true)');
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/012_supplier_inbox_receipts.sql',import.meta.url),'utf8'));
  // Row locks require UPDATE rights on controls; the existing review-control migration grants these.
  await db.exec('GRANT UPDATE(paused) ON nest_mind_pilot.controls TO nest_mind_app; SET ROLE nest_mind_app');
  const q:ActivityQuery=async(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  assert.equal((await ingestSupplierInboxReceipt(q,'missing',receipt,now)).status,'paused');
  assert.equal((await ingestSupplierInboxReceipt(q,'paused',receipt,now)).status,'paused');
  const a=await ingestSupplierInboxReceipt(q,'a',receipt,now);assert.deepEqual(a,{status:'recorded',drafts:1,tasks:1,canSpend:false,canSend:false,canExecute:false});
  assert.equal((await ingestSupplierInboxReceipt(q,'a',receipt,now)).status,'duplicate');
  assert.equal((await ingestSupplierInboxReceipt(q,'a',{...receipt,executionId:'44'},now)).tasks,0);
  assert.equal((await ingestSupplierInboxReceipt(q,'b',receipt,now)).tasks,1);
  const rows=(await q('SELECT owner_id,source_verified,status FROM nest_mind_pilot.tasks ORDER BY owner_id',[])).rows;
  assert.deepEqual(rows,[{owner_id:'a',source_verified:false,status:'needs-evidence'},{owner_id:'b',source_verified:false,status:'needs-evidence'}]);
  assert.equal((await q('SELECT count(*)::int n FROM nest_mind_pilot.supplier_inbox_receipts',[])).rows[0].n,3);
  const own=await listSupplierInboxEvidence(q,'a');assert.equal(own.receipts.length,2);assert.equal(own.drafts.length,1);assert.equal(own.canExecute,false);
  assert.equal((await listSupplierInboxEvidence(q,'paused')).drafts.length,0);
 }finally{await db.close()}
});
