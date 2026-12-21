import {reviewCommerceQuote,type CommerceQuote} from './nest-mind-commerce';
export type MarketingOpportunity={channel:string; evidenceVerified:boolean; projectedOrders:number; quotePerOrder:CommerceQuote};
/** Scenario analysis only; projections are not observed sales. No campaign execution. */
export function reviewMarketingOpportunity(input:MarketingOpportunity){
 if(typeof input.channel!=='string'||!input.channel.trim()||input.channel.length>80||typeof input.evidenceVerified!=='boolean'||!Number.isSafeInteger(input.projectedOrders)||input.projectedOrders<1||input.projectedOrders>10000)throw new RangeError('Invalid campaign scenario');
 const quote=reviewCommerceQuote(input.quotePerOrder);
 const maxAcquisitionCents=Math.max(0,Math.floor(input.quotePerOrder.revenueCents*0.8)-(quote.totalCostCents-input.quotePerOrder.acquisitionCostCents));
 return {channel:input.channel,disposition:!input.evidenceVerified?'needs-evidence':quote.disposition,projectedContributionCents:quote.contributionCents*input.projectedOrders,maxAcquisitionCents,marginBps:quote.marginBps,canExecute:false as const};
}
