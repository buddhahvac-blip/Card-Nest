import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareSupplierOffers,type SupplierOffer} from '../lib/nest-mind-supplier';
const today='2026-12-18';
const offer:SupplierOffer={supplier:'A',sourceReference:'quote-1',quoteDate:today,verified:true,quote:{revenueCents:10000,productCostCents:5500,inboundFreightCents:500,outboundFulfillmentCents:500,feesCents:500,acquisitionCostCents:200,otherVariableCostCents:300,costsConfirmed:true}};
const b={...offer,supplier:'B',sourceReference:'quote-2',quote:{...offer.quote,productCostCents:6000}};
const compare=(a:SupplierOffer=offer,other:SupplierOffer=b)=>compareSupplierOffers('English booster box',1,[a,other],today);
test('ranks confirmed comparable offers by contribution, not sticker price',()=>{const x=compare();assert.equal(x.recommendedIndex,0);assert.equal(x.offers[0].landedCostCents,6000);assert.equal(x.canExecute,false)});
test('higher freight can reverse ranking',()=>{const x=compare({...offer,quote:{...offer.quote,inboundFreightCents:1200}});assert.equal(x.recommendedIndex,1)});
test('unverified, future, invalid and stale quotes held',()=>{for(const a of [{...offer,verified:false},{...offer,quoteDate:'2026-12-19'},{...offer,quoteDate:'2026-11-17'},{...offer,quoteDate:'2026-11-31'}])assert.equal(compare(a).recommendedIndex,1)});
test('uncertain or sub-target costs cannot win',()=>{const x=compare({...offer,quote:{...offer.quote,costsConfirmed:false}},{...b,quote:{...b.quote,feesCents:501}});assert.equal(x.recommendedIndex,null)});
test('rejects noncomparable revenue and missing quote reference',()=>{assert.throws(()=>compare(offer,{...b,quote:{...b.quote,revenueCents:11000}}));assert.throws(()=>compare({...offer,sourceReference:''}))});

test('supports ten comparable offers and rejects more than ten or fewer than two',()=>{
 const offers=Array.from({length:10},(_,i)=>({...offer,supplier:'Supplier '+i,sourceReference:'quote-'+i,quote:{...offer.quote,productCostCents:5500-i*10}}));
 const result=compareSupplierOffers('English booster box',1,offers,today);
 assert.equal(result.offers.length,10);assert.equal(result.recommendedIndex,9);assert.equal(result.canExecute,false);
 assert.throws(()=>compareSupplierOffers('English booster box',1,[...offers,offer],today),RangeError);
 assert.throws(()=>compareSupplierOffers('English booster box',1,[offer],today),RangeError);
});
