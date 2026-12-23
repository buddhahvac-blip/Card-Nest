import {reviewCommerceQuote, type CommerceQuote} from './nest-mind-commerce';

export type SupplierOffer = {supplier:string;sourceReference:string;quoteDate:string;verified:boolean;quote:CommerceQuote};
export type SupplierComparison = {product:string;quantity:number;offers:Array<{supplier:string;sourceReference:string;quoteDate:string;landedCostCents:number;review:ReturnType<typeof reviewCommerceQuote>;eligible:boolean;reason:string}>;recommendedIndex:number|null;canExecute:false};

export function compareSupplierOffers(product:string,quantity:number,offers:SupplierOffer[],today:string):SupplierComparison {
 if(!product.trim()||!Number.isSafeInteger(quantity)||quantity<1||quantity>10000||offers.length<2||offers.length>10)throw new RangeError('Invalid comparison scope.');
 const dateMs=(date:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return NaN;const ms=Date.parse(date+'T00:00:00Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date?ms:NaN};
 const now=dateMs(today);if(!Number.isFinite(now))throw new RangeError('Invalid review date.');
 const revenue=offers[0].quote.revenueCents;
 const result=offers.map(offer=>{
  if(!offer.supplier.trim()||!offer.sourceReference.trim()||offer.quote.revenueCents!==revenue)throw new RangeError('Compare identical sale revenue, supplier and source evidence.');
  const review=reviewCommerceQuote(offer.quote);
  const elapsed=(now-dateMs(offer.quoteDate))/86400000;
  const current=Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=30;
  const eligible=current&&offer.verified===true&&review.disposition==='owner-review';
  const reason=!current?'Quote date missing, invalid, future or older than 30 days':!offer.verified?'Supplier and quote not owner-verified':review.disposition==='needs-evidence'?'Costs incomplete':review.disposition==='below-target'?'Below 20% target':'Eligible for owner review only';
  return {supplier:offer.supplier,sourceReference:offer.sourceReference,quoteDate:offer.quoteDate,landedCostCents:offer.quote.productCostCents+offer.quote.inboundFreightCents,review,eligible,reason};
 });
 let recommendedIndex:number|null=null;
 result.forEach((offer,i)=>{if(offer.eligible&&(recommendedIndex===null||offer.review.contributionCents>result[recommendedIndex].review.contributionCents))recommendedIndex=i});
 return {product:product.trim(),quantity,offers:result,recommendedIndex,canExecute:false};
}
