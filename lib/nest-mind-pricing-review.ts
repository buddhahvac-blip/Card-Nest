import {z} from 'zod';
import {createHash} from 'node:crypto';
import type {ActivityQuery} from './nest-mind-activity';

const cents=z.number().int().nonnegative().max(100_000_000);
const positiveCents=cents.positive();
const sku=z.string().regex(/^[A-Z0-9_-]{1,40}$/);
const game=z.enum(['Pokemon','One Piece']);
const language=z.enum(['English','Japanese']);
const marketUrl=z.string().regex(/^https:\/\/tcgcsv\.com\/tcgplayer\/(3|68|85)\/\d+\/prices$/);
const discoveryUrl=z.string().regex(/^https:\/\/tcgcsv\.com\/tcgplayer\/(3|68|85)\/\d+\/products$/);
const row=z.strictObject({
 sku,name:z.string().min(1).max(160),game,language,productType:z.string().min(1).max(100),productId:z.number().int().positive().nullable(),
 websiteSuggestedShelfCents:cents.nullable(),websiteDealerEstimateCents:cents.nullable(),
 marketReferenceCents:positiveCents.nullable(),marketSourceUrl:marketUrl.nullable(),
 disposition:z.enum(['HOLD_PRODUCT_IDENTITY','HOLD_MARKET_EVIDENCE','HOLD_VERIFIED_WHOLESALE_AND_COSTS','HOLD_MARGIN_FLOOR_ABOVE_MARKET','PROPOSE_PRICE_OWNER_REVIEW'])
}).superRefine((r,ctx)=>{
 if((r.marketReferenceCents===null)!==(r.marketSourceUrl===null)||(r.marketReferenceCents!==null&&!r.productId))ctx.addIssue({code:'custom',message:'Market evidence requires exact identity and source'});
});
export const pricingSnapshotSchema=z.strictObject({
 version:z.literal(1),status:z.enum(['PARTIAL_SOURCE_EVIDENCE','DAILY_REVIEW_READY']),
 feedUpdatedAt:z.iso.datetime({precision:3}),catalogObservedAt:z.iso.datetime({precision:3}),unretrievedFiles:z.number().int().min(0).max(100),
 rows:z.array(row).min(1).max(200),
 discovery:z.array(z.strictObject({productId:z.number().int().positive(),name:z.string().min(1).max(160),game,language,releaseDate:z.string().min(1).max(40),marketReferenceCents:positiveCents.nullable(),sourceUrl:discoveryUrl,officialReferenceUrl:z.string().regex(/^https:\/\/(?:en\.onepiece-cardgame\.com|www\.pokemon\.com|www\.pokemon-card\.com)\//).nullable().optional(),artReferenceStatus:z.enum(['OFFICIAL_REFERENCE_PERMISSION_NEEDED','SET_REFERENCE_EXACT_PACKAGE_AND_PERMISSION_NEEDED','ART_SOURCE_NEEDED']).optional()})).max(25)
}).superRefine((s,ctx)=>{
 if(new Set(s.rows.map(r=>r.sku)).size!==s.rows.length||new Set(s.discovery.map(d=>d.productId)).size!==s.discovery.length)ctx.addIssue({code:'custom',message:'Duplicate pricing evidence'});
 if(s.status==='DAILY_REVIEW_READY'&&s.unretrievedFiles!==0)ctx.addIssue({code:'custom',message:'Incomplete source evidence cannot be ready'});
});
export type PricingSnapshot=z.infer<typeof pricingSnapshotSchema>;
export function pricingSnapshotSummary(s:PricingSnapshot){
 return {catalogCount:s.rows.length,exactMappings:s.rows.filter(r=>r.productId!==null).length,marketReferences:s.rows.filter(r=>r.marketReferenceCents!==null).length,discoveryCount:s.discovery.length,unretrievedFiles:s.unretrievedFiles};
}

const approvalInput=z.strictObject({
 sku,productId:z.number().int().positive(),identityVerified:z.boolean(),
 marketPriceCents:positiveCents,marketObservedAt:z.iso.datetime({precision:3}),marketSourceVerified:z.boolean(),
 currentPriceCents:positiveCents,quoteExpiresAt:z.iso.datetime({precision:3}),wholesaleVerified:z.boolean(),
 stockVerified:z.boolean(),authenticityVerified:z.boolean(),shippingAndDutyVerified:z.boolean(),allVariableCostsVerified:z.boolean(),
 wholesaleUnitCents:positiveCents,inboundFreightCents:cents,outboundFulfillmentCents:cents,paymentFeesCents:cents,taxAndOtherCostsCents:cents,
 ownerPolicyVerified:z.boolean(),maxPriceChangeBps:z.number().int().min(0).max(10000).nullable()
});
/** Auto-evaluate eligibility, not public authority. The proposed price matches the lowest credible comparable market reference. */
export function evaluatePricingApproval(raw:unknown,nowIso:string){
 const p=approvalInput.parse(raw),now=Date.parse(nowIso);
 if(!Number.isFinite(now)||new Date(now).toISOString()!==nowIso)throw new RangeError('Invalid review time');
 const costs=p.wholesaleUnitCents+p.inboundFreightCents+p.outboundFulfillmentCents+p.paymentFeesCents+p.taxAndOtherCostsCents;
 const floor=Math.ceil(costs*100/80),contribution=p.marketPriceCents-costs;
 const age=now-Date.parse(p.marketObservedAt),change=Math.ceil(Math.abs(p.marketPriceCents-p.currentPriceCents)*10000/p.currentPriceCents);
 const reasons:string[]=[];
 if(!p.identityVerified)reasons.push('PRODUCT_IDENTITY_UNVERIFIED');
 if(!p.marketSourceVerified||age<0||age>36*3600000)reasons.push('MARKET_EVIDENCE_STALE_OR_UNVERIFIED');
 if(!p.wholesaleVerified||Date.parse(p.quoteExpiresAt)<now)reasons.push('WHOLESALE_QUOTE_UNVERIFIED_OR_EXPIRED');
 if(!p.stockVerified)reasons.push('STOCK_UNVERIFIED');
 if(!p.authenticityVerified)reasons.push('AUTHENTICITY_UNVERIFIED');
 if(!p.shippingAndDutyVerified||!p.allVariableCostsVerified)reasons.push('LANDED_COSTS_INCOMPLETE');
 if(contribution*10000<p.marketPriceCents*2000)reasons.push('BELOW_20_PERCENT_MARGIN');
 if(!p.ownerPolicyVerified||p.maxPriceChangeBps===null)reasons.push('OWNER_PRICE_CHANGE_POLICY_REQUIRED');
 else if(change>p.maxPriceChangeBps)reasons.push('CHANGE_EXCEEDS_OWNER_POLICY');
 return {status:reasons.length?'HELD':'INTERNAL_APPROVAL_ELIGIBLE',reasons,marginFloorCents:floor,marketPriceCents:p.marketPriceCents,proposedPriceCents:reasons.length?null:p.marketPriceCents,marginBps:Math.floor(contribution*10000/p.marketPriceCents),priceChangeBps:change,canPublish:false as const,canSpend:false as const,canExecute:false as const};
}

export async function readPricingReview(query:ActivityQuery,ownerId:string){
 if(!ownerId||ownerId.length>200)throw new RangeError('Owner binding required');
 const [snapshots,suppliers,reviews]=await Promise.all([
  query(`SELECT snapshot_key,payload FROM nest_mind_pilot.pricing_review_snapshots WHERE owner_id=$1 ORDER BY feed_updated_at DESC,recorded_at DESC LIMIT 1`,[ownerId]),
  query(`SELECT supplier_name,product_name,unit_cost_cents,min_units,max_units,quoted_on,source_url,status,notes
   FROM nest_mind_pilot.supplier_opportunities WHERE offer_kind='wholesale' AND status='proposed' ORDER BY imported_at DESC LIMIT 20`,[]),
  query(`SELECT sku,decision,reasons,proposed_price_cents,margin_bps,reviewed_at FROM nest_mind_pilot.pricing_approval_reviews WHERE owner_id=$1 ORDER BY reviewed_at DESC LIMIT 20`,[ownerId])
 ]);
 const raw=snapshots.rows[0]?.payload;
 const snapshot=raw===undefined?null:pricingSnapshotSchema.parse(typeof raw==='string'?JSON.parse(raw):raw);
 return {snapshot,snapshotKey:snapshot?String(snapshots.rows[0].snapshot_key):null,recentReviews:reviews.rows,summary:snapshot?pricingSnapshotSummary(snapshot):null,wholesaleCandidates:suppliers.rows.map(x=>({...x,verifiedForPricing:false})),priceChangesApplied:0,productsPublished:0,canPublish:false as const,canSpend:false as const};
}

export const ownerPricingReviewSchema=z.strictObject({
 requestId:z.string().uuid(),sku,quoteReference:z.string().min(1).max(200),quoteExpiresAt:z.iso.datetime({precision:3}),
 identityVerified:z.boolean(),wholesaleVerified:z.boolean(),stockVerified:z.boolean(),authenticityVerified:z.boolean(),shippingAndDutyVerified:z.boolean(),allVariableCostsVerified:z.boolean(),
 wholesaleUnitCents:positiveCents,inboundFreightCents:cents,outboundFulfillmentCents:cents,paymentFeesCents:cents,taxAndOtherCostsCents:cents,
 ownerPolicyVerified:z.boolean(),maxPriceChangeBps:z.number().int().min(0).max(10000)
});
export function reviewOwnerPricingCandidate(snapshot:PricingSnapshot,raw:unknown,now:string){
 const p=ownerPricingReviewSchema.parse(raw),row=snapshot.rows.find(x=>x.sku===p.sku);
 if(!row||!row.productId||!row.marketSourceUrl||row.marketReferenceCents===null||!row.websiteSuggestedShelfCents)throw new RangeError('Current exact-product market reference and shelf estimate required.');
 return evaluatePricingApproval({sku:p.sku,productId:row.productId,identityVerified:p.identityVerified,marketPriceCents:row.marketReferenceCents,marketObservedAt:snapshot.feedUpdatedAt,marketSourceVerified:true,currentPriceCents:row.websiteSuggestedShelfCents,quoteExpiresAt:p.quoteExpiresAt,wholesaleVerified:p.wholesaleVerified,stockVerified:p.stockVerified,authenticityVerified:p.authenticityVerified,shippingAndDutyVerified:p.shippingAndDutyVerified,allVariableCostsVerified:p.allVariableCostsVerified,wholesaleUnitCents:p.wholesaleUnitCents,inboundFreightCents:p.inboundFreightCents,outboundFulfillmentCents:p.outboundFulfillmentCents,paymentFeesCents:p.paymentFeesCents,taxAndOtherCostsCents:p.taxAndOtherCostsCents,ownerPolicyVerified:p.ownerPolicyVerified,maxPriceChangeBps:p.maxPriceChangeBps},now);
}
export async function saveOwnerPricingReview(query:ActivityQuery,ownerId:string,snapshotKey:string,snapshot:PricingSnapshot,raw:unknown,now:string){
 if(!ownerId||!snapshotKey)throw new RangeError('Owner and snapshot required');
 const p=ownerPricingReviewSchema.parse(raw);
 const decision=reviewOwnerPricingCandidate(snapshot,p,now);
 const quoteHash=createHash('sha256').update(p.quoteReference).digest('hex');
 const result=await query(`INSERT INTO nest_mind_pilot.pricing_approval_reviews(owner_id,request_id,snapshot_key,sku,decision,reasons,proposed_price_cents,market_price_cents,margin_floor_cents,margin_bps,price_change_bps,policy_cap_bps,quote_reference_hash,reviewed_at)
  VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING request_id`,
 [ownerId,p.requestId,snapshotKey,p.sku,decision.status,JSON.stringify(decision.reasons),decision.proposedPriceCents,decision.marketPriceCents,decision.marginFloorCents,decision.marginBps,decision.priceChangeBps,p.maxPriceChangeBps,quoteHash,now]);
 return {...decision,recorded:result.rows.length===1};
}

const productArtEvidenceSchema=z.strictObject({
 productId:z.number().int().positive(),
 kind:z.enum(['owner-photo','manufacturer-reference','supplier-reference','unverified-online-image']),
 assetReference:z.string().min(1).max(300),
 sourceUrl:z.string().regex(/^https:\/\//).nullable(),
 usageRightsVerified:z.boolean(),
 licenseOrPermissionReference:z.string().min(1).max(300).nullable(),
 exactProductVerified:z.boolean(),
 actualInventoryPhoto:z.boolean()
});
export function evaluateProductArtEvidence(raw:unknown){
 const image=productArtEvidenceSchema.parse(raw),reasons:string[]=[];
 if(!image.exactProductVerified)reasons.push('EXACT_PRODUCT_IMAGE_UNVERIFIED');
 if(image.kind==='unverified-online-image'||!image.usageRightsVerified)reasons.push('USAGE_RIGHTS_UNVERIFIED');
 if(image.kind!=='owner-photo'&&(!image.sourceUrl||!image.licenseOrPermissionReference))reasons.push('SOURCE_AND_PERMISSION_REQUIRED');
 if(image.kind!=='owner-photo'&&image.actualInventoryPhoto)reasons.push('REFERENCE_IMAGE_CANNOT_CLAIM_PHYSICAL_STOCK');
 return {status:reasons.length?'HELD':'ART_REVIEW_ELIGIBLE',reasons,displayLabel:image.kind==='owner-photo'&&image.actualInventoryPhoto?'Actual inventory photo':'Reference packaging — not a stock photo',mayClaimOriginalOwnership:image.kind==='owner-photo'&&image.usageRightsVerified,canPublish:false as const};
}
