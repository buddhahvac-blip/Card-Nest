import {createHash} from 'node:crypto';
import {z} from 'zod';
import {database} from '@/lib/postgres';
import {strictBody,failure,json,rateLimit} from '@/lib/http';
import {RetailQuoteError,saveRetailQuote,createRetailQuoteStore,type RetailQuoteSaved,type RetailQuoteNotifier} from '@/lib/retail-order';
export const dynamic='force-dynamic';

const schema=z.strictObject({
 requestId:z.string().uuid(),
 name:z.string().trim().min(2).max(80),
 business:z.string().trim().min(2).max(120),
 email:z.string().trim().email().max(254),
 notes:z.string().trim().max(500),
 items:z.array(z.strictObject({sku:z.string().max(40),quantity:z.number().int().min(1).max(99)})).min(1).max(73)
});

const store=createRetailQuoteStore((sql,params)=>database().query<RetailQuoteSaved>(sql,params));

const notify:RetailQuoteNotifier=async(record,code)=>{
 const key=process.env.RESEND_API_KEY,from=process.env.RETAIL_ORDER_FROM;
 if(!key||!from)throw new Error('Retail quote notification is not configured');
 const response=await fetch('https://api.resend.com/emails',{
  method:'POST',
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'retail-'+record.id},
  body:JSON.stringify({from,to:['cardnestsupport@gmail.com'],reply_to:record.email,subject:'NestRune retail quote '+code+' — '+record.subject.replace(/^Retail partner quote: /,'').slice(0,100),text:['Reference: '+code,'Contact: '+record.name,'Email: '+record.email,record.message].join('\n')}),
  signal:AbortSignal.timeout(10000)
 });
 if(!response.ok)throw new Error('Retail quote notification rejected');
 const result=await response.json();
 if(typeof result.id!=='string')throw new Error('Retail quote notification not accepted');
};

export async function POST(req:Request){
 try{
  const input=await strictBody(req,schema,12000);
  const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||req.headers.get('x-real-ip')||'unknown';
  await rateLimit('retail:'+createHash('sha256').update(ip).digest('hex').slice(0,24),5);
  const result=await saveRetailQuote(input,store,notify,()=>console.warn('Retail quote saved; email notification not confirmed. Check the founder support inbox.'));
  return json(result);
 }catch(error){
  return error instanceof RetailQuoteError?json({error:error.message},error.status):failure(error);
 }
}
