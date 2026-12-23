import test from 'node:test';
import assert from 'node:assert/strict';
import {creativeReview} from '../lib/meridian-creative';
const evidence={catalogCount:62,freshMarketSkuCount:4,supplierCount:8,unconfirmedUnits:73};
test('creative proposals cannot authorize execution or invent profit',()=>{for(const c of creativeReview(evidence)){assert.equal(c.assessment.executionAuthorized,false);assert.equal(c.assessment.projectedContributionCents,null);assert.equal(c.assessment.status,'blocked');assert.ok(c.guardrails.length>=4)}});
test('unconfirmed inventory blocks bundle readiness',()=>{assert.equal(creativeReview(evidence).find(c=>c.id==='nest-bundles')?.inventoryBlocked,true);assert.equal(creativeReview({...evidence,unconfirmedUnits:0}).find(c=>c.id==='nest-bundles')?.inventoryBlocked,false)});
