import {createHash} from 'node:crypto';
import {database} from '@/lib/postgres';
import {strictBody,failure,json,rateLimit,RequestError} from '@/lib/http';
import {collectorInquirySchema,saveCollectorInquiry,CollectorInquiryConflict} from '@/lib/collector-inquiry';
export const dynamic='force-dynamic';
export async function POST(req:Request){try{
 const b=await strictBody(req,collectorInquirySchema,4096);
 const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
 await rateLimit('collector-inquiry:'+createHash('sha256').update(ip).digest('hex').slice(0,24),5);
 const r=await saveCollectorInquiry(async(sql,params)=>database().query(sql,params),b);
 return json({code:r.code},r.created?201:200);
 }catch(e){if(e instanceof CollectorInquiryConflict)return failure(new RequestError(e.message,409));return failure(e)}}
