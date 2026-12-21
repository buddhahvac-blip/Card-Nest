import {runProfitabilityAgent,type MarginEvidence} from './nest-mind-profitability-runner';
import {reviewSupplierQuote,type SupplierEvidence} from './nest-mind-supplier-runner';
import {reviewCustomerLead,type LeadEvidence} from './nest-mind-customer-runner';
export function coordinatedReview(input:{supplier:SupplierEvidence;leads:LeadEvidence[]},now:string,paused:boolean){
 if(typeof paused!=='boolean'||!Array.isArray(input.leads)||input.leads.length>100)throw new RangeError('Invalid review scope');
 const base={canSpend:false as const,canSend:false as const,canExecute:false as const};
 if(paused)return {...base,status:'paused' as const};
 const profitability=runProfitabilityAgent(input.supplier.margin,now,false);
 const supplier=reviewSupplierQuote(input.supplier,now,false);
 const seen=new Set<string>();
 const customers=input.leads.filter(l=>{if(seen.has(l.leadId))throw new RangeError('Duplicate lead');seen.add(l.leadId);return true}).map(l=>reviewCustomerLead(l,now,false));
 const qualified=supplier.status==='reviewed'&&supplier.qualified&&profitability.status==='reviewed'&&profitability.meetsTarget;
 return {...base,status:'owner-review' as const,profitability,supplier,customers,recommendation:qualified&&customers.some(c=>c.status==='draft-for-owner-review')?'review-opportunity':'hold-for-review'};
}
