import type {MarginEvidence} from './nest-mind-profitability-runner';
export type BusinessSnapshot={sku:string;inventoryUnits:number;saleCents:number;landedCostCents:number;feeCents:number;shippingCents:number;otherVariableCents:number;observedAt:string;source:'sample'|'verified-read-only';verified:boolean};
export function prepareBusinessEvidence(s:BusinessSnapshot,now:string){
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(s.sku)||!Number.isSafeInteger(s.inventoryUnits)||s.inventoryUnits<0||typeof s.verified!=='boolean'||!['sample','verified-read-only'].includes(s.source))throw new RangeError('Invalid snapshot');
 const amounts=[s.saleCents,s.landedCostCents,s.feeCents,s.shippingCents,s.otherVariableCents];
 if(amounts.some(v=>!Number.isSafeInteger(v)||v<0||v>100000000)||s.saleCents===0)throw new RangeError('Invalid amounts');
 const age=Date.parse(now)-Date.parse(s.observedAt);
 const fresh=Number.isFinite(age)&&age>=0&&age<=86400000;
 const margin:MarginEvidence={saleCents:s.saleCents,landedCostCents:s.landedCostCents,feeCents:s.feeCents,shippingCents:s.shippingCents,otherVariableCents:s.otherVariableCents,observedAt:s.observedAt,verified:s.verified&&fresh&&s.source==='verified-read-only'};
 return {sku:s.sku,inventoryUnits:s.inventoryUnits,source:s.source,margin,canWrite:false as const,canSpend:false as const};
}
