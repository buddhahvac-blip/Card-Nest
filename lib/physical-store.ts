import {z} from 'zod';
import {RequestError} from './http';
export const sku=z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,47}$/);
const photo=z.string().max(200).regex(/^\/(physical-store|pokemon-collectibles|one-piece-collectibles)\/real\/[A-Za-z0-9_-]+\.(webp|png|jpg|jpeg)$/);
export const inventoryInput=z.strictObject({
 sku,name:z.string().trim().min(2).max(120),category:z.enum(['pokemon','one-piece','other']),
 condition:z.string().trim().min(2).max(120),price_cents:z.number().int().min(100).max(10000000),
 quantity:z.number().int().min(0).max(10000),photo_path:z.union([z.literal(''),photo]),
 verified:z.boolean(),revision:z.number().int().min(0).max(2147483646)
}).refine(p=>!p.verified||p.photo_path!=='',{message:'Verified listings require an exact-item photo'});
export type InventoryInput=z.infer<typeof inventoryInput>;
export type Product=Omit<InventoryInput,'verified'|'revision'>;
export type Inventory=InventoryInput;
export const cartInput=z.strictObject({items:z.array(z.strictObject({sku,quantity:z.number().int().min(1).max(20)})).min(1).max(20)});
export type CartInput=z.infer<typeof cartInput>;
export function quoteCart(input:CartInput,products:Product[]){
 const seen=new Set<string>();
 const lines=input.items.map(item=>{
  if(seen.has(item.sku))throw new RequestError('Duplicate cart items',400);
  seen.add(item.sku);
  const p=products.find(p=>p.sku===item.sku);
  if(!p||p.quantity<item.quantity||!Number.isSafeInteger(p.price_cents)||p.price_cents<100||p.price_cents>10000000)throw new RequestError('Stock or pricing changed; refresh the catalog',409);
  return {sku:p.sku,name:p.name,quantity:item.quantity,unitCents:p.price_cents,lineCents:p.price_cents*item.quantity};
 });
 return {lines,subtotalCents:lines.reduce((sum,l)=>sum+l.lineCents,0),currency:'usd' as const,paymentEnabled:false,shippingAndTax:'pending' as const};
}
export function storePreviewEnabled(env:Record<string,string|undefined>=process.env){return env.PHYSICAL_STORE_PREVIEW_ENABLED==='true'}
