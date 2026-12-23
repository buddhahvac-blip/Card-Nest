import {evaluateStrategy,type StrategyProposal} from './meridian-strategy';
export type Scenario = {name:'conservative'|'expected'|'optimistic'; revenueCents:number; variableCostCents:number};
export function simulateStrategy(base:StrategyProposal, scenarios:Scenario[]){
 const names=['conservative','expected','optimistic'];
 if(scenarios.length!==3||new Set(scenarios.map(s=>s.name)).size!==3||scenarios.some(s=>!names.includes(s.name)||!Number.isSafeInteger(s.revenueCents)||s.revenueCents<=0||!Number.isSafeInteger(s.variableCostCents)||s.variableCostCents<0))throw new RangeError('Three valid scenarios required');
 const results=names.map(name=>{const s=scenarios.find(x=>x.name===name)!;return {...s,...evaluateStrategy({...base,revenueCents:s.revenueCents,variableCostCents:s.variableCostCents})}});
 const [low,mid,high]=results;
 if(low.revenueCents>mid.revenueCents||mid.revenueCents>high.revenueCents||low.variableCostCents<mid.variableCostCents||mid.variableCostCents<high.variableCostCents)throw new RangeError('Scenarios must be ordered by conservative assumptions');
 const downside=low.projectedContributionCents!;
 const reasons=Array.from(new Set(results.flatMap(r=>r.reasons)));
 if(downside<0)reasons.push('Conservative scenario projects a contribution loss');
 return {scenarios:results,downsideContributionCents:downside,expectedContributionCents:mid.projectedContributionCents,upsideContributionCents:high.projectedContributionCents,status:reasons.length?'blocked':'owner_review',reasons,executionAuthorized:false as const};
}
