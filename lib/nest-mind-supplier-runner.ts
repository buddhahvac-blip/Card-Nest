import {runProfitabilityAgent,type MarginEvidence} from './nest-mind-profitability-runner';
export type SupplierEvidence={supplierId:string;identityVerified:boolean;quoteVerified:boolean;minimumUnits:number;availableCapitalCents:number;margin:MarginEvidence};
export function reviewSupplierQuote(e:SupplierEvidence,now:string,paused:boolean){
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(e.supplierId)||typeof e.identityVerified!=='boolean'||typeof e.quoteVerified!=='boolean'||!Number.isSafeInteger(e.minimumUnits)||e.minimumUnits<1||e.minimumUnits>100000||!Number.isSafeInteger(e.availableCapitalCents)||e.availableCapitalCents<0)throw new RangeError('Invalid supplier evidence');
 const base={supplierId:e.supplierId,canPurchase:false as const,canSend:false as const};
 const margin=runProfitabilityAgent({...e.margin,verified:e.margin.verified&&e.identityVerified&&e.quoteVerified},now,paused);
 if(margin.status!=='reviewed')return {...base,status:margin.status};
 const minimumCommitmentCents=e.minimumUnits*e.margin.landedCostCents;
 return {...base,status:'reviewed' as const,marginBps:margin.marginBps,minimumCommitmentCents,withinCapital:minimumCommitmentCents<=e.availableCapitalCents,qualified:margin.meetsTarget&&minimumCommitmentCents<=e.availableCapitalCents,recommendation:margin.meetsTarget&&minimumCommitmentCents<=e.availableCapitalCents?'request-owner-review':'negotiate-or-decline'};
}
