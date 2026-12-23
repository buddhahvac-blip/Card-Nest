import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateStrategy,type Scenario} from '../lib/meridian-scenarios';
const base={revenueCents:10000,variableCostCents:6000,upfrontCents:0,authorizedCapitalCents:0,evidenceVerified:true,brandFit:true,customerValue:true,riskReviewed:true};
const scenarios:Scenario[]=[{name:'conservative',revenueCents:8000,variableCostCents:7000},{name:'expected',revenueCents:10000,variableCostCents:6000},{name:'optimistic',revenueCents:12000,variableCostCents:5000}];
test('expected profit cannot override downside margin',()=>{const r=simulateStrategy(base,scenarios);assert.equal(r.expectedContributionCents,4000);assert.equal(r.status,'blocked');assert.equal(r.executionAuthorized,false)});
test('downside loss is identified',()=>{const r=simulateStrategy(base,[{...scenarios[0],variableCostCents:9000},...scenarios.slice(1)]);assert.equal(r.downsideContributionCents,-1000);assert.ok(r.reasons.includes('Conservative scenario projects a contribution loss'))});
test('passing scenarios remain review only',()=>{const r=simulateStrategy(base,[{...scenarios[0],variableCostCents:6000},...scenarios.slice(1)]);assert.equal(r.status,'owner_review');assert.equal(r.executionAuthorized,false)});
test('invalid or unordered assumptions rejected',()=>{assert.throws(()=>simulateStrategy(base,scenarios.slice(1)));assert.throws(()=>simulateStrategy(base,[{...scenarios[0],revenueCents:13000},...scenarios.slice(1)]))});
