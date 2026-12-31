import {createHash} from 'node:crypto';
import {strictBody,json,failure,rateLimit} from '@/lib/http';
import {database} from '@/lib/postgres';
import {storefrontAnalyticsSchema,recordStorefrontAnalytics} from '@/lib/storefront-analytics';
export const dynamic='force-dynamic';
export async function POST(req:Request){try{
 // Honor browser privacy headers, without writing an event.
 if(req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1')return json({saved:false});
 const data=await strictBody(req,storefrontAnalyticsSchema,512);
 const hash=createHash('sha256').update(data.session).digest('hex').slice(0,32);
 await rateLimit('storefront-analytics:'+hash,60);
 await recordStorefrontAnalytics((sql,params)=>database().query(sql,params),data);
 return json({saved:true});
 }catch(e){return failure(e)}}
