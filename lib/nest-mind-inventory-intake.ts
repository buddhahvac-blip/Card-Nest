/** Private, provider-independent physical-product draft intake. No database, model, image upload or storefront writes. */
export type ProductIntake={sku:string;name:string;category:string;quantity:string;unitVariableCost:string;unitPrice:string;artworkName:string;stockConfirmed:boolean;costsConfirmed:boolean;artworkConfirmed:boolean};
export const PRODUCT_CATEGORIES=['Pokémon','One Piece','Lorcana','Accessories','Other'] as const;
const money=(v:string)=>{if(!/^\d{1,6}(\.\d{1,2})?$/.test(v.trim()))return null;const [a,b='']=v.trim().split('.');return Number(a)*100+Number((b+'00').slice(0,2))};
const clean=(v:string,max:number)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max&&!/[\x00-\x1f\x7f]/.test(v);
export function prepareProductDraft(input:ProductIntake,existingSkus:readonly string[]=[]){
 const sku=input.sku.trim().toUpperCase(),name=input.name.trim(),category=input.category;
 if(!/^[A-Z0-9][A-Z0-9_-]{0,79}$/.test(sku))throw new RangeError('Enter an exact SKU (letters, numbers, hyphens or underscores).');
 if(existingSkus.some(s=>s.toUpperCase()===sku))throw new RangeError('This SKU is already in the draft batch. Reconcile its quantity instead.');
 if(!clean(name,180)||!PRODUCT_CATEGORIES.some(c=>c===category))throw new RangeError('Enter a product name and category.');
 if(!/^\d{1,6}$/.test(input.quantity.trim()))throw new RangeError('Quantity must be a whole number.');
 const quantity=Number(input.quantity),unitCostCents=money(input.unitVariableCost),requestedPriceCents=input.unitPrice.trim()?money(input.unitPrice):null;
 if(quantity<1||unitCostCents===null||input.unitPrice.trim()&&requestedPriceCents===null)throw new RangeError('Enter a positive quantity and valid per-unit dollar amounts.');
 const minimumPriceCents=Math.max(1,Math.ceil(unitCostCents*5/4));
 const suggestedPriceCents=requestedPriceCents??minimumPriceCents;
 if(suggestedPriceCents<1)throw new RangeError('Proposed price must be greater than zero.');
 const artwork=clean(input.artworkName,180)&&/\.(jpe?g|png|webp)$/i.test(input.artworkName.trim())?input.artworkName.trim():null;
 const blockers:string[]=[];
 if(input.stockConfirmed!==true)blockers.push('Confirm physical custody, available units and any existing reservations.');
 if(input.costsConfirmed!==true)blockers.push('Confirm all variable costs, including fees at the proposed price and Hawaii freight.');
 if(!artwork||input.artworkConfirmed!==true)blockers.push('Attach and confirm an accurate, authorized product photograph.');
 if(suggestedPriceCents*4<unitCostCents*5)blockers.push('Proposed contribution margin is below 20%.');
 return {sku,name,category,quantity,unitCostCents,minimumPriceCents,suggestedPriceCents,marginBps:Math.floor((suggestedPriceCents-unitCostCents)*10000/suggestedPriceCents),artwork,blockers,status:blockers.length?'needs-evidence' as const:'owner-review' as const,canPublish:false as const,canWriteInventory:false as const};
}
export type ProductDraft=ReturnType<typeof prepareProductDraft>;
