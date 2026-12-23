/** Portable, read-only agent. No external actions or financial authority. */
export type MarginEvidence={saleCents:number;landedCostCents:number;feeCents:number;shippingCents:number;otherVariableCents:number;verified:boolean;observedAt:string};
export function runProfitabilityAgent(e:MarginEvidence,now:string,paused:boolean){
 const values=[e.saleCents,e.landedCostCents,e.feeCents,e.shippingCents,e.otherVariableCents];
 if(typeof paused!=='boolean'||typeof e.verified!=='boolean'||values.some(v=>!Number.isSafeInteger(v)||v<0||v>100000000)||e.saleCents===0)throw new RangeError('Invalid margin evidence');
 const age=Date.parse(now)-Date.parse(e.observedAt);
 const base={canSpend:false as const,canExecuteExternal:false as const};
 if(paused)return {...base,status:'paused' as const};
 if(!e.verified||!Number.isFinite(age)||age<0||age>86400000)return {...base,status:'needs-evidence' as const};
 const contributionCents=e.saleCents-e.landedCostCents-e.feeCents-e.shippingCents-e.otherVariableCents;
 const meetsTarget=contributionCents*5>=e.saleCents;
 return {...base,status:'reviewed' as const,contributionCents,marginBps:Math.floor(contributionCents*10000/e.saleCents),meetsTarget,recommendation:meetsTarget?'retain-for-review':'review-price-or-cost'};
}
