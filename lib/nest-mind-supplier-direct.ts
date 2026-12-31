import {createHash} from 'node:crypto';
import {z} from 'zod';
import type {ActivityQuery} from './nest-mind-activity';
import {pricingSnapshotSchema,type PricingSnapshot} from './nest-mind-pricing-review';
const amount=z.number().int().nonnegative().max(10_000_000).nullable();
const code=z.string().regex(/^[a-z0-9_-]{1,80}$/);
export const supplierProgramSchema=z.strictObject({supplier_id:code,supplier_name:z.string().min(1).max(100),observed_at:z.string(),source_url:z.string().url().startsWith('https://'),account_status:z.enum(['pending','onboarding-available','approved','blocked','unknown']),direct_status:z.enum(['advertised','confirmed','not-supported','unknown']),offer_access:z.enum(['manual-quote','authorized-feed','unconfirmed','unavailable']),image_status:z.enum(['permission-offered','verified','unconfirmed']),evidence_summary:z.string().min(1).max(400),next_step:z.string().min(1).max(400)});
export type SupplierProgram=z.infer<typeof supplierProgramSchema>;
export const supplierDirectReviewSchema=z.strictObject({requestId:z.string().uuid(),supplierId:code,sku:z.string().regex(/^[A-Z0-9_-]{1,40}$/),productId:z.number().int().positive().max(2147483647),quoteReference:z.string().trim().min(1).max(200),quoteObservedAt:z.iso.datetime({precision:3}),expiresAt:z.iso.datetime({precision:3}),destinationRegion:z.string().regex(/^[A-Z]{2}$/),quantity:z.number().int().min(1).max(20),stockQuantity:z.number().int().nonnegative().max(10000).nullable(),supplierUnitCents:amount,directFreightCents:amount,purchaseTaxAndOtherCents:amount,paymentFixedFeeCents:amount,paymentFeeBps:z.number().int().min(0).max(3000).nullable(),exactProductVerified:z.boolean(),authenticityVerified:z.boolean(),stockVerified:z.boolean(),destinationQuoteVerified:z.boolean(),allVariableCostsVerified:z.boolean(),listingImageVerified:z.boolean()});
export function evaluateDirectEvidence(program:SupplierProgram|null,snapshot:PricingSnapshot,raw:unknown,now:string){
 const p=supplierDirectReviewSchema.parse(raw),t=Date.parse(now);if(!Number.isFinite(t)||new Date(t).toISOString()!==now)throw new RangeError('Invalid review time');
 const r=snapshot.rows.find(x=>x.sku===p.sku&&x.productId===p.productId),reasons:string[]=[];
 if(!program||program.supplier_id!==p.supplierId||program.account_status!=='approved'||program.direct_status!=='confirmed')reasons.push('SUPPLIER_DIRECT_ACCOUNT_NOT_CONFIRMED');
 if(program){const age=t-Date.parse(program.observed_at);if(!Number.isFinite(age)||age<0||age>30*86400000)reasons.push('SUPPLIER_TERMS_NEED_REVERIFICATION');}
 if(!r||!p.exactProductVerified||r.language!=='English')reasons.push('EXACT_ENGLISH_PRODUCT_NOT_VERIFIED');
 if(!p.authenticityVerified)reasons.push('AUTHENTICITY_NOT_VERIFIED');
 if(!p.stockVerified||p.stockQuantity===null||p.stockQuantity<p.quantity)reasons.push('STOCK_UNAVAILABLE_OR_UNVERIFIED');
 if(!p.destinationQuoteVerified)reasons.push('DESTINATION_DELIVERY_NOT_CONFIRMED');
 const observed=Date.parse(p.quoteObservedAt),expiry=Date.parse(p.expiresAt);
 if(observed>t||t-observed>24*3600000||expiry<=t||expiry<=observed)reasons.push('QUOTE_STALE_OR_EXPIRED');
 const marketAge=t-Date.parse(snapshot.feedUpdatedAt),market=r?.marketReferenceCents??null;
 if(market===null||!r?.marketSourceUrl||marketAge<0||marketAge>36*3600000)reasons.push('MARKET_REFERENCE_STALE_OR_MISSING');
 if(!p.listingImageVerified||program?.image_status!=='verified')reasons.push('LISTING_IMAGE_RIGHTS_NOT_CONFIRMED');
 const costs=[p.supplierUnitCents,p.directFreightCents,p.purchaseTaxAndOtherCents,p.paymentFixedFeeCents,p.paymentFeeBps];
 const complete=costs.every(x=>x!==null)&&p.supplierUnitCents!>0&&p.allVariableCostsVerified;
 if(!complete)reasons.push('DELIVERED_COSTS_INCOMPLETE');
 let floor:number|null=null,marginBps:number|null=null;
 if(complete){const total=p.supplierUnitCents!*p.quantity+p.directFreightCents!+p.purchaseTaxAndOtherCents!+p.paymentFixedFeeCents!,fee=p.paymentFeeBps!;
  let minimum=Math.ceil(total*10000/(8000-fee));while((minimum-total-Math.ceil(minimum*fee/10000))*10000<minimum*2000)minimum++;
  floor=Math.ceil(minimum/p.quantity);if(market!==null){const revenue=market*p.quantity;const contribution=revenue-total-Math.ceil(revenue*fee/10000);marginBps=Math.floor(contribution*10000/revenue);if(marginBps<2000)reasons.push('MARKET_PRICE_BELOW_20_PERCENT_MARGIN');}
 }
 return {decision:reasons.length?'HELD' as const:'REVIEW_ELIGIBLE' as const,reasons,marketReferenceCents:market,minimumUnitPriceCents:floor,marketMarginBps:marginBps,targetMarginBps:2000,canPublish:false as const,canPurchase:false as const,canCharge:false as const};
}
export async function readSupplierDirectReview(query:ActivityQuery,ownerId:string){
 if(!ownerId||ownerId.length>200)throw new RangeError('Owner binding required');
 const [programResult,priceResult,reviews]=await Promise.all([query(`SELECT DISTINCT ON(supplier_id) supplier_id,supplier_name,observed_at,source_url,account_status,direct_status,offer_access,image_status,evidence_summary,next_step FROM nest_mind_pilot.supplier_direct_program_evidence WHERE owner_id=$1 ORDER BY supplier_id,observed_at DESC,recorded_at DESC`,[ownerId]),query(`SELECT snapshot_key,payload FROM nest_mind_pilot.pricing_review_snapshots WHERE owner_id=$1 ORDER BY feed_updated_at DESC,recorded_at DESC LIMIT 1`,[ownerId]),query(`SELECT supplier_id,sku,decision,reasons,minimum_unit_price_cents,market_reference_cents,recorded_at FROM nest_mind_pilot.supplier_direct_offer_reviews WHERE owner_id=$1 ORDER BY recorded_at DESC LIMIT 20`,[ownerId])]);
 const programs=programResult.rows.map(r=>supplierProgramSchema.parse({...r,observed_at:r.observed_at instanceof Date?r.observed_at.toISOString():String(r.observed_at)}));
 const data=priceResult.rows[0];const snapshot=data?pricingSnapshotSchema.parse(typeof data.payload==='string'?JSON.parse(data.payload):data.payload):null;
 return {programs,snapshotKey:data?String(data.snapshot_key):null,snapshot,products:snapshot?.rows.filter(r=>r.language==='English'&&r.productId!==null).map(r=>({sku:r.sku,name:r.name,productType:r.productType,productId:r.productId,marketReferenceCents:r.marketReferenceCents}))??[],recentReviews:reviews.rows,confirmedPrograms:programs.filter(p=>p.account_status==='approved'&&p.direct_status==='confirmed').length,canPublish:false,canPurchase:false,canCharge:false};
}
export async function saveSupplierDirectReview(query:ActivityQuery,ownerId:string,raw:unknown,now:string){
 const p=supplierDirectReviewSchema.parse(raw),d=await readSupplierDirectReview(query,ownerId);if(!d.snapshot||!d.snapshotKey)throw new RangeError('Current exact-market snapshot required');
 const program=d.programs.find(x=>x.supplier_id===p.supplierId);if(!program)throw new RangeError('Recorded supplier program required');
 const result=evaluateDirectEvidence(program,d.snapshot,p,now);
 const costs={stockQuantity:p.stockQuantity,supplierUnitCents:p.supplierUnitCents,directFreightCents:p.directFreightCents,purchaseTaxAndOtherCents:p.purchaseTaxAndOtherCents,paymentFixedFeeCents:p.paymentFixedFeeCents,paymentFeeBps:p.paymentFeeBps};
 const receipt=await query(`WITH enabled AS (SELECT owner_id FROM nest_mind_pilot.controls WHERE owner_id=$1 AND paused=false FOR SHARE) INSERT INTO nest_mind_pilot.supplier_direct_offer_reviews(owner_id,request_id,supplier_id,sku,product_id,market_snapshot_key,quote_reference_hash,destination_region,quantity,observed_at,expires_at,decision,reasons,reviewed_costs,minimum_unit_price_cents,market_reference_cents) SELECT owner_id,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16 FROM enabled ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING request_id`,[ownerId,p.requestId,p.supplierId,p.sku,p.productId,d.snapshotKey,createHash('sha256').update(p.quoteReference).digest('hex'),p.destinationRegion,p.quantity,p.quoteObservedAt,p.expiresAt,result.decision,JSON.stringify(result.reasons),JSON.stringify(costs),result.minimumUnitPriceCents,result.marketReferenceCents]);
 return {...result,recorded:receipt.rows.length===1};
}
