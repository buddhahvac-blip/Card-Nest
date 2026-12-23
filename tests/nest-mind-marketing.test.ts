import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewMarketingOpportunity} from '../lib/nest-mind-marketing';
const quote={revenueCents:10000,productCostCents:5000,inboundFreightCents:500,outboundFulfillmentCents:500,feesCents:500,acquisitionCostCents:1000,otherVariableCostCents:0,costsConfirmed:true};
test('marketing scenario calculates contribution and acquisition ceiling',()=>{
 const r=reviewMarketingOpportunity({channel:'organic',evidenceVerified:true,projectedOrders:3,quotePerOrder:quote});
 assert.equal(r.projectedContributionCents,7500);
 assert.equal(r.maxAcquisitionCents,1500);
 assert.equal(r.marginBps,2500);
 assert.equal(r.disposition,'owner-review');
 assert.equal(r.canExecute,false);
});
test('unverified evidence blocks recommendation',()=>assert.equal(reviewMarketingOpportunity({channel:'social',evidenceVerified:false,projectedOrders:1,quotePerOrder:quote}).disposition,'needs-evidence'));
test('excess acquisition cost fails margin target',()=>assert.equal(reviewMarketingOpportunity({channel:'paid',evidenceVerified:true,projectedOrders:1,quotePerOrder:{...quote,acquisitionCostCents:1600}}).disposition,'below-target'));
test('invalid order forecast rejected',()=>assert.throws(()=>reviewMarketingOpportunity({channel:'paid',evidenceVerified:true,projectedOrders:0,quotePerOrder:quote}),RangeError));
