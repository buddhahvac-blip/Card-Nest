import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EVIDENCE_REVIEW_SQL,reviewMarketReference,runEvidenceReview} from '../lib/nest-mind-evidence-review';
import type {ActivityQuery} from '../lib/nest-mind-activity';

const now='2026-12-21T07:45:00.000Z';
const row={sku:'E04',product_name:'Example ETB',catalog_price_cents:14500,availability_status:'unverified',source_name:'CCG Index test fixture',source_url:'https://ccgindex.com/item/123',region:'US national',observation_type:'market_index',price_cents:11326,shipping_cents:null,observed_at:'2026-12-21T03:08:34.922Z'};
const snapshot={catalog_count:62,observation_count:2,supplier_count:8,unconfirmed_units:20,market:[row],suppliers:[{status:'historical',offer_kind:'wholesale',count:2}],feeds:[{feed_key:'inventory-on-hand',status:'needs-evidence',source_as_of:null}]};
test('exact market reference reports raw difference without confusing index with resale or stock',()=>{
 const r=reviewMarketReference(row,Date.parse(now));
 assert.equal(r?.status,'reference-only');assert.equal(r?.differenceCents,3174);assert.equal(r?.shippingCents,null);assert.equal(r?.availability,'Unverified');
});
test('old and future observations never become fresh',()=>{
 assert.equal(reviewMarketReference({...row,observed_at:'2026-12-19T00:00:00Z'},Date.parse(now))?.status,'stale');
 assert.equal(reviewMarketReference({...row,observed_at:'2026-12-22T00:00:00Z'},Date.parse(now))?.status,'future');
});
test('invalid amounts, wrong source, data type, region and unsafe URLs excluded',()=>{
 for(const changes of [{price_cents:-1},{price_cents:0},{price_cents:NaN},{source_url:'javascript:alert(1)'},{source_url:'https://ccgindex.com.evil.test/item/123'},{source_url:'https://ccgindex.com/item/123?token=secret'},{observation_type:'asking'},{region:'unknown'},{observed_at:'bad'}]){
  assert.equal(reviewMarketReference({...row,...changes},Date.parse(now)),null);
 }
});
test('one bounded read-only snapshot gives evidence review and hard-disabled business actions',async()=>{
 let queries=0;
 const q:ActivityQuery=async(sql,params)=>{queries++;assert.equal(sql,EVIDENCE_REVIEW_SQL);assert.deepEqual(params,[]);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|TRUNCATE)\b/i);return {rows:[snapshot]}};
 const report=await runEvidenceReview(q,now);
 assert.equal(queries,1);assert.equal(report.freshMarketSkuCount,1);assert.equal(report.supplierCount,8);assert.equal(report.unconfirmedUnits,20);
 assert.equal(report.canSpend,false);assert.equal(report.canSend,false);assert.equal(report.canExecute,false);assert.equal(report.pricingReady,false);assert.equal(report.procurementReady,false);assert.equal(report.inventoryReady,false);assert.equal(report.salesReady,false);
});
test('stale, malformed and absent feeds do not create readiness',async()=>{
 const q:ActivityQuery=async()=>({rows:[{...snapshot,market:[{...row,observed_at:'2026-12-19T00:00:00Z'},{...row,source_url:'bad'}],feeds:[{feed_key:'traffic',status:'observed',source_as_of:'2026-12-18T00:00:00Z'}]}]});
 const report=await runEvidenceReview(q,now);assert.equal(report.freshMarketSkuCount,0);assert.equal(report.rejectedMarketRows,1);assert.equal(report.feeds[0].fresh,false);
});
test('empty or malformed snapshot fails closed',async()=>{
 await assert.rejects(runEvidenceReview(async()=>({rows:[]}),now));
 await assert.rejects(runEvidenceReview(async()=>({rows:[{...snapshot,catalog_count:-1}]}),now));
 await assert.rejects(runEvidenceReview(async()=>({rows:[{...snapshot,market:Array(101).fill(row)}]}),now));
});
