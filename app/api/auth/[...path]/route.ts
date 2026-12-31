import {auth} from '@/lib/auth/server';
import {json,sameOrigin,limitedText,RequestError} from '@/lib/http';
import {throttleAuth,auditDenied} from '@/lib/security';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {isIsolatedPilotAuth,permittedIsolatedAuthPost,isolatedAuthQuotaKey} from '@/lib/nest-mind-auth-policy';
export const dynamic='force-dynamic';

function logAuthFailure(error:unknown){
 const e=error as {name?:string;message?:string;code?:string};
 console.error('NestRune auth failure',{
  name:e?.name,
  code:e?.code,
  cookieSecretConfigured:!!process.env.NEON_AUTH_COOKIE_SECRET,
  baseUrlConfigured:!!process.env.NEON_AUTH_BASE_URL
 })
}

export async function GET(req:Request,context:{params:Promise<{path:string[]}>}){
 try{return await auth().handler().GET(req,context)}
 catch(error){logAuthFailure(error);return json({error:'Accounts are not configured yet.'},503)}
}

export async function POST(req:Request,context:{params:Promise<{path:string[]}>}){
 try{sameOrigin(req);await limitedText(req.clone(),8192)}catch(e){return json({error:(e as RequestError).message},(e as RequestError).status||400)}
 const path=new URL(req.url).pathname;
 if(path.includes('/sign-up')&&process.env.PUBLIC_SIGNUPS_ENABLED!=='true')return json({error:'New accounts open after the launch review. Existing testers can sign in.'},403);
 try{
  if(process.env.NEST_MIND_ISOLATED_ONLY==='true'){
   if(!isIsolatedPilotAuth(process.env))return json({error:'Isolated accounts unavailable'},503);
   if(!permittedIsolatedAuthPost(path,process.env))return json({error:'Owner login only'},403);
   const query=activityQuery();if(!query)return json({error:'Isolated rate limiter unavailable'},503);
   const key=isolatedAuthQuotaKey(req.headers.get('x-vercel-ip')||'unknown');
   // A separate, hashed pre-auth namespace in the existing restricted rate-limit table.
   // Use the existing run action constraint; this key cannot match a real Neo Auth user ID.
   const limited=await query(`INSERT INTO nest_mind_pilot.review_rate_limits(owner_id,action,request_count,expires_at)
    VALUES($1,'run',1,now()+interval '1 minute') ON CONFLICT(owner_id,action)
    DO UPDATE SET request_count=CASE WHEN nest_mind_pilot.review_rate_limits.expires_at<=now() THEN 1 ELSE nest_mind_pilot.review_rate_limits.request_count+1 END,
    expires_at=CASE WHEN nest_mind_pilot.review_rate_limits.expires_at<=now() THEN now()+interval '1 minute' ELSE nest_mind_pilot.review_rate_limits.expires_at END
    WHERE nest_mind_pilot.review_rate_limits.expires_at<=now() OR nest_mind_pilot.review_rate_limits.request_count<5 RETURNING request_count`,[key]);
   if(!limited.rows.length)return json({error:'Please wait a minute before trying again'},429);
   const response=await auth().handler().POST(req,context);
   if(response.status>=400)console.warn('Isolated owner authentication denied',{status:response.status});
   return response;
  }
  await throttleAuth(req,path);const response=await auth().handler().POST(req,context);if(response.status>=400&&(path.includes('sign-in')||path.includes('reset-password')))await auditDenied('auth-denied',null);return response}
 catch(error){if(error instanceof RequestError)return json({error:error.message},error.status);logAuthFailure(error);if(process.env.NEST_MIND_ISOLATED_ONLY!=='true')await auditDenied('auth-denied',null);return json({error:'Account service unavailable'},503)}
}
