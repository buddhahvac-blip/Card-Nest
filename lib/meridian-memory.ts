export type BusinessOutcome={ownerId:string;id:string;strategyId:string;verified:boolean;revenueCents:number;variableCostCents:number;completedAt:string};
export function summarizeBusinessMemory(ownerId:string,records:BusinessOutcome[],asOf:string){
 if(!ownerId||!Number.isFinite(Date.parse(asOf)))throw new RangeError('Invalid memory scope');
 const seen=new Set<string>();
 const groups=new Map<string,{strategyId:string;observations:number;profitable:number;contributionCents:number}>();
 for(const r of records){
  if(r.ownerId!==ownerId||r.verified!==true||!r.id||!r.strategyId||seen.has(r.id)||!Number.isFinite(Date.parse(r.completedAt))||Date.parse(r.completedAt)>Date.parse(asOf)||![r.revenueCents,r.variableCostCents].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1_000_000_000))continue;
  seen.add(r.id);
  const g=groups.get(r.strategyId)??{strategyId:r.strategyId,observations:0,profitable:0,contributionCents:0};
  const p=r.revenueCents-r.variableCostCents;
  g.observations++;g.profitable+=Number(p>0);g.contributionCents+=p;
  groups.set(r.strategyId,g);
 }
 return [...groups.values()].map(g=>({...g,averageContributionCents:Math.round(g.contributionCents/g.observations),confidence:g.observations>=5?'limited-history':'insufficient-history'}));
}
