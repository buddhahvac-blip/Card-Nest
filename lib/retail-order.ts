import {retailCatalog} from './retail-catalog';

export type RetailQuoteInput = {
 requestId:string;name:string;business:string;email:string;notes:string;
 items:{sku:string;quantity:number}[];
};
export type RetailQuoteRecord = {id:string;name:string;email:string;subject:string;message:string};
export type RetailQuoteSaved = RetailQuoteRecord & {number:string|number};
export type RetailQuoteStore = (record:RetailQuoteRecord)=>Promise<{record:RetailQuoteSaved;created:boolean}>;
export type RetailQuoteNotifier = (record:RetailQuoteSaved,code:string)=>Promise<void>;

export class RetailQuoteError extends Error {
 constructor(message:string,public status=400){super(message)}
}

export function makeRetailQuote(input:RetailQuoteInput):RetailQuoteRecord {
 const seen=new Set<string>();
 let total=0,quoteCount=0;
 const lines=[...input.items].sort((a,b)=>a.sku.localeCompare(b.sku)).map(item=>{
  const product=retailCatalog.find(p=>p.sku===item.sku);
  if(!product||seen.has(item.sku)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99)throw new RetailQuoteError('Invalid or duplicate product code or quantity');
  seen.add(item.sku);
  const price=product.dealerCents;
  if(price===null)quoteCount++;else total+=price*item.quantity;
  return [product.sku,product.name,product.language,product.format,'x'+item.quantity,price===null?'QUOTE':'$'+(price/100).toFixed(2)+'/unit'].join(' · ');
 });
 if(!lines.length)throw new RetailQuoteError('Select at least one product');
 return {
  id:input.requestId,
  name:input.name,
  email:input.email.toLowerCase(),
  subject:('Retail partner quote: '+input.business.replace(/[\r\n]/g,' ')).slice(0,120),
  message:['Retail partner quote request — not a paid order','Business: '+input.business,'Catalog: 2026-11-23',...lines,'Estimated subtotal: $'+(total/100).toFixed(2)+' plus '+quoteCount+' quote-only SKU(s). GET and freight excluded.','Notes: '+input.notes].join('\n')
 };
}


export function createRetailQuoteStore(query:(sql:string,params:unknown[])=>Promise<{rows:RetailQuoteSaved[]}>):RetailQuoteStore {
 return async record=>{
  const insert=await query(
   "INSERT INTO support_tickets(id,name,email,category,subject,message) VALUES($1,$2,$3,'general',$4,$5) ON CONFLICT(id) DO NOTHING RETURNING id,number,name,email,subject,message",
   [record.id,record.name,record.email,record.subject,record.message]
  );
  if(insert.rows[0])return {record:insert.rows[0],created:true};
  const existing=await query("SELECT id,number,name,email,subject,message FROM support_tickets WHERE id=$1 AND category='general'",[record.id]);
  if(!existing.rows[0])throw new RetailQuoteError('Unable to recover this quote request. Please contact NestRune.',409);
  return {record:existing.rows[0],created:false};
 };
}

export async function saveRetailQuote(input:RetailQuoteInput,store:RetailQuoteStore,notify:RetailQuoteNotifier,onNotificationError:()=>void=()=>{}){
 const wanted=makeRetailQuote(input);
 const {record,created}=await store(wanted);
 if(record.id!==wanted.id||record.name!==wanted.name||record.email!==wanted.email||record.subject!==wanted.subject||record.message!==wanted.message){
  throw new RetailQuoteError('This request reference was already used for a different request. Start a new request.',409);
 }
 const code='CN-'+String(record.number).padStart(6,'0');
 // A durable record is the source of truth. Notifications are best-effort:
 // a resend or a lost response must not create a second inquiry.
 if(created){
  try{await notify(record,code)}catch{onNotificationError()}
 }
 return {code};
}
