import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendStrategies} from '../lib/meridian-recommendations';
test('evidence gaps generate actionable research recommendations',()=>{
 const r=recommendStrategies({catalogCount:62,freshMarketSkuCount:4,supplierCount:8,unconfirmedUnits:73});
 assert.deepEqual(r.map(x=>x.id),['inventory','market','supplier','retention']);
 for(const x of r){assert.equal(x.executionAuthorized,false);assert.equal(x.status,'blocked');assert.equal(x.projectedContributionCents,null);}
});
test('resolved gaps do not generate redundant recommendations',()=>{
 assert.deepEqual(recommendStrategies({catalogCount:4,freshMarketSkuCount:4,supplierCount:0,unconfirmedUnits:0}).map(x=>x.id),['retention']);
});
