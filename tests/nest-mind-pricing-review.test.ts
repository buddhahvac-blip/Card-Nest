import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {evaluatePricingApproval,pricingSnapshotSchema,pricingSnapshotSummary,readPricingReview,saveOwnerPricingReview,evaluateProductArtEvidence} from '../lib/nest-mind-pricing-review';
import type {ActivityQuery} from '../lib/nest-mind-activity';
const now='2026-12-30T12:00:00.000Z';
const market='2026-12-30T10:00:00.000Z';
const base={sku:'E04',productId:704143,identityVerified:true,marketPriceCents:10000,marketObservedAt:market,marketSourceVerified:true,currentPriceCents:11000,quoteExpiresAt:'2026-12-31T12:00:00.000Z',wholesaleVerified:true,stockVerified:true,authenticityVerified:true,shippingAndDutyVerified:true,allVariableCostsVerified:true,wholesaleUnitCents:7000,inboundFreightCents:200,outboundFulfillmentCents:200,paymentFeesCents:100,taxAndOtherCostsCents:100,ownerPolicyVerified:true,maxPriceChangeBps:1000};
test('approval gate accepts reviewed evidence, margin and approved bounded price changes, never publishes',()=>{
 const r=evaluatePricingApproval(base,now);assert.equal(r.status,'INTERNAL_APPROVAL_ELIGIBLE');assert.equal(r.proposedPriceCents,10000);assert.equal(r.canPublish,false);assert.equal(r.canSpend,false);
});
test('unknown wholesale, authenticity, stock, stale market, incomplete fees and absent owner policy hold the price',()=>{
 for(const change of [{wholesaleVerified:false},{authenticityVerified:false},{stockVerified:false},{marketObservedAt:'2026-12-28T00:00:00.000Z'},{allVariableCostsVerified:false},{ownerPolicyVerified:false},{maxPriceChangeBps:500},{wholesaleUnitCents:8500}]){const r=evaluatePricingApproval({...base,...change},now);assert.equal(r.status,'HELD');assert.equal(r.proposedPriceCents,null);assert.equal(r.canPublish,false)}
});
const snapshot={version:1,status:'PARTIAL_SOURCE_EVIDENCE',feedUpdatedAt:market,catalogObservedAt:now,unretrievedFiles:37,rows:[{sku:'E04',name:'30th Celebration',game:'Pokemon',language:'English',productType:'Standard Elite Trainer Box',productId:704143,websiteSuggestedShelfCents:18500,websiteDealerEstimateCents:13900,marketReferenceCents:12256,marketSourceUrl:'https://tcgcsv.com/tcgplayer/3/24722/prices',disposition:'HOLD_VERIFIED_WHOLESALE_AND_COSTS'}],discovery:[]};
test('snapshot is bounded, exact-source scoped, and cannot claim readiness for missing files',()=>{
 const p=pricingSnapshotSchema.parse(snapshot);assert.deepEqual(pricingSnapshotSummary(p),{catalogCount:1,exactMappings:1,marketReferences:1,discoveryCount:0,unretrievedFiles:37});
 assert.throws(()=>pricingSnapshotSchema.parse({...snapshot,status:'DAILY_REVIEW_READY'}));
 assert.throws(()=>pricingSnapshotSchema.parse({...snapshot,rows:[{...snapshot.rows[0],marketSourceUrl:'https://unknown.example/data'}]}));
 assert.throws(()=>pricingSnapshotSchema.parse({...snapshot,rows:[snapshot.rows[0],snapshot.rows[0]]}));
});
test('isolated SQL dashboard reads only the owner snapshot and keeps wholesale candidates unverified',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE nest_mind_app; CREATE SCHEMA nest_mind_pilot; GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app; CREATE TABLE nest_mind_pilot.supplier_opportunities(supplier_name text,product_name text,unit_cost_cents int,min_units int,max_units int,quoted_on date,source_url text,status text,notes text,offer_kind text,imported_at timestamptz default now()); GRANT SELECT ON nest_mind_pilot.supplier_opportunities TO nest_mind_app");
  await db.exec(readFileSync(new URL('../db/nest-mind-pilot/013_pricing_review_snapshots.sql',import.meta.url),'utf8'));
  await db.query('INSERT INTO nest_mind_pilot.pricing_review_snapshots(owner_id,snapshot_key,feed_updated_at,catalog_observed_at,status,payload) VALUES($1,$2,$3,$4,$5,$6)',['a','fixture',market,now,'PARTIAL_SOURCE_EVIDENCE',JSON.stringify(snapshot)]);
  await db.exec("INSERT INTO nest_mind_pilot.supplier_opportunities(supplier_name,product_name,unit_cost_cents,status,offer_kind) VALUES('Candidate','ETB',3429,'proposed','wholesale'); SET ROLE nest_mind_app");
  const q:ActivityQuery=(sql,params)=>db.query<Record<string,unknown>>(sql,params);
  const a=await readPricingReview(q,'a');assert.equal(a.summary?.marketReferences,1);assert.equal(a.wholesaleCandidates[0].verifiedForPricing,false);assert.equal(a.canPublish,false);
  const input={requestId:'550e8400-e29b-41d4-a716-446655440000',sku:'E04',quoteReference:'SYNTHETIC TEST QUOTE',quoteExpiresAt:'2026-12-31T12:00:00.000Z',identityVerified:true,wholesaleVerified:true,stockVerified:true,authenticityVerified:true,shippingAndDutyVerified:true,allVariableCostsVerified:true,wholesaleUnitCents:7000,inboundFreightCents:200,outboundFulfillmentCents:200,paymentFeesCents:100,taxAndOtherCostsCents:100,ownerPolicyVerified:true,maxPriceChangeBps:4000};
  const decision=await saveOwnerPricingReview(q,'a','fixture',a.snapshot!,input,now);assert.equal(decision.status,'INTERNAL_APPROVAL_ELIGIBLE');assert.equal(decision.recorded,true);assert.equal(decision.canPublish,false);
  assert.equal((await saveOwnerPricingReview(q,'a','fixture',a.snapshot!,input,now)).recorded,false);
  assert.equal((await readPricingReview(q,'a')).recentReviews.length,1);
  assert.equal((await readPricingReview(q,'b')).snapshot,null);
  await assert.rejects(()=>q('DELETE FROM nest_mind_pilot.pricing_review_snapshots',[]));
 }finally{await db.close()}
});

test('art approval holds copied or falsely labeled images, permits authorized reference only for review',()=>{
 const a={productId:704143,kind:'manufacturer-reference',assetReference:'manufacturer product photo',sourceUrl:'https://example.com/product',usageRightsVerified:true,licenseOrPermissionReference:'authorized media kit',exactProductVerified:true,actualInventoryPhoto:false};
 assert.equal(evaluateProductArtEvidence(a).status,'ART_REVIEW_ELIGIBLE');assert.equal(evaluateProductArtEvidence(a).mayClaimOriginalOwnership,false);assert.equal(evaluateProductArtEvidence(a).canPublish,false);
 assert.equal(evaluateProductArtEvidence({...a,kind:'unverified-online-image'}).status,'HELD');assert.equal(evaluateProductArtEvidence({...a,actualInventoryPhoto:true}).status,'HELD');
});
