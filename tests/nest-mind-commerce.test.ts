import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewCommerceQuote, pilotPermission, COMMERCE_AGENTS, type CommerceQuote} from '../lib/nest-mind-commerce';
const valid: CommerceQuote = {revenueCents:10000,productCostCents:6500,inboundFreightCents:500,outboundFulfillmentCents:300,feesCents:300,acquisitionCostCents:200,otherVariableCostCents:200,costsConfirmed:true};
test('exact 20% margin is reviewable, never executable',()=>{
 const result=reviewCommerceQuote(valid); assert.equal(result.totalCostCents,8000);assert.equal(result.contributionCents,2000);assert.equal(result.marginBps,2000);assert.equal(result.disposition,'owner-review');assert.equal(result.canExecute,false);
});
test('one cent below margin target is held',()=>{const result=reviewCommerceQuote({...valid,feesCents:301});assert.equal(result.disposition,'below-target');assert.equal(result.meetsTarget,false)});
test('unconfirmed costs cannot pass review',()=>{assert.equal(reviewCommerceQuote({...valid,costsConfirmed:false}).disposition,'needs-evidence')});
test('losses are calculated accurately',()=>{const result=reviewCommerceQuote({...valid,productCostCents:12000});assert.equal(result.contributionCents,-3500);assert.equal(result.marginBps,-3500);assert.equal(result.disposition,'below-target')});
test('invalid and missing cent values fail closed',()=>{for(const revenueCents of [0,-1,NaN,Infinity,12.5,100_000_001])assert.throws(()=>reviewCommerceQuote({...valid,revenueCents}),RangeError);assert.throws(()=>reviewCommerceQuote({...valid,feesCents:-1}),RangeError);assert.throws(()=>reviewCommerceQuote({...valid,feesCents:undefined as unknown as number}),RangeError)});
test('no write actions execute in pilot',()=>{for(const action of ['buy-inventory','refund','send-email','publish-listing','change-price','unknown'])assert.equal(pilotPermission(action),'blocked');assert.equal(pilotPermission('review-quote'),'analysis-only')});
test('only real available manual review is ready; no fake running status',()=>{assert.equal(COMMERCE_AGENTS.filter(x=>x.state==='manual-ready').length,1);assert.equal(COMMERCE_AGENTS.find(x=>x.state==='manual-ready')?.id,'profitability')});
