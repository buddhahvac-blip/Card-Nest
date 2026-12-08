import {database} from '@/lib/postgres';
import {failure,json,RequestError,strictBody,rateLimit} from '@/lib/http';
import {cartInput,quoteCart,storePreviewEnabled} from '@/lib/physical-store';
import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const requestInput=cartInput.extend({contact:z.strictObject({name:z.string().trim().min(2).max(80),email:z.string().trim().email().max(254),zip:z.string().regex(/^\d{5}$/)})});
export async function POST(req:Request){try{
 if(!storePreviewEnabled())throw new RequestError('Store preview is closed',503);
 const b=await strictBody(req,z.union([cartInput,requestInput]),4096);
 const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||'unknown';
 await rateLimit('physical-cart:'+createHash('sha256').update(ip).digest('hex').slice(0,24),'contact' in b?5:30);
 const r=await database().query('SELECT sku,name,category,condition,price_cents,quantity,photo_path FROM physical_inventory WHERE verified=true AND quantity>0 AND sku=ANY($1::text[])',[b.items.map(i=>i.sku)]);
 const quote=quoteCart(b,r.rows);
 if('contact' in b){
  const contact=b.contact;
  const message=['Physical cart inquiry — not a payment, reservation or completed sale.',...quote.lines.map(l=>l.sku+' | '+l.name+' × '+l.quantity+' | $'+(l.lineCents/100).toFixed(2)),'Merchandise subtotal: $'+(quote.subtotalCents/100).toFixed(2),'US shipping ZIP: '+contact.zip,'Confirm exact stock, shipping, taxes, condition and return terms before sending payment instructions.'].join('\n');
  const ticket=await database().query("INSERT INTO support_tickets(id,name,email,category,subject,message) VALUES($1,$2,$3,'general','Physical cart purchase inquiry',$4) RETURNING number",[randomUUID(),contact.name,contact.email.toLowerCase(),message]);
  return json({...quote,reference:'CN-'+String(ticket.rows[0].number).padStart(6,'0')});
 }
 return json(quote);
}catch(e){return failure(e)}}
