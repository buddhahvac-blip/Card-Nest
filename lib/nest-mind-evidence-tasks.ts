import type {WorkSignal} from './nest-mind-operations';
type EvidenceCounts={reviewedAt:string;catalogCount:number;freshMarketSkuCount:number;supplierCount:number;unconfirmedUnits:number;missingFeeds:number};
export function evidenceTasks(input:EvidenceCounts):WorkSignal[]{
 if(!Number.isFinite(Date.parse(input.reviewedAt))||new Date(input.reviewedAt).toISOString()!==input.reviewedAt)throw RangeError('Invalid review date');
 const counts=[input.catalogCount,input.freshMarketSkuCount,input.supplierCount,input.unconfirmedUnits,input.missingFeeds];
 if(counts.some(v=>!Number.isSafeInteger(v)||v<0)||input.freshMarketSkuCount>input.catalogCount)throw RangeError('Invalid evidence counts');
 const tasks:WorkSignal[]=[];
 const add=(kind:WorkSignal['kind'],subjectId:string)=>tasks.push({kind,subjectId,observedAt:input.reviewedAt,sourceVerified:false});
 if(input.unconfirmedUnits>0)add('inventory-conflict','pilot-unconfirmed-custody');
 // The evidence review does not attest actual wholesale quotes, sale receipts or full landed cost.
 add('supplier-quote','pilot-verified-supplier-terms');
 add('margin-review','pilot-verified-landed-costs');
 if(input.catalogCount===0||input.freshMarketSkuCount<input.catalogCount)add('market-research','pilot-market-coverage');
 if(input.missingFeeds>0)add('acquisition-review','pilot-authorized-growth-feeds');
 return tasks;
}
