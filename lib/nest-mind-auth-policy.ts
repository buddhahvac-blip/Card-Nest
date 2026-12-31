import {isSyntheticAssistantQA,isSyntheticAssistantRef} from './nest-mind-synthetic-assistant-policy';
import {createHash} from 'node:crypto';
export const PILOT_AUTH_URL='https://ep-quiet-smoke-bn3pansq.neonauth.c-10.us-east-2.aws.neon.tech/nest_mind/auth';
type Env=Record<string,string|undefined>;
export function isIsolatedPilotAuth(env:Env){
 if(isSyntheticAssistantRef(env))return isSyntheticAssistantQA(env);
 return env.NEST_MIND_ISOLATED_ONLY==='true'&&env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF==='nest-mind-commerce-pilot'&&!env.DATABASE_URL&&env.NEON_AUTH_BASE_URL===PILOT_AUTH_URL;
}
const postPaths=new Set(['/api/auth/sign-in/email','/api/auth/sign-out','/api/auth/request-password-reset','/api/auth/reset-password','/api/auth/email-otp/send-verification-otp','/api/auth/email-otp/verify-email']);
export function permittedIsolatedAuthPost(path:string,env:Env={}){if(isSyntheticAssistantRef(env))return isSyntheticAssistantQA(env)&&(path==='/api/auth/sign-in/email'||path==='/api/auth/sign-out');return postPaths.has(path)}
export function isolatedAuthQuotaKey(ip:string){
 // Non-user namespace; digest only, no raw IP, email, password or OTP stored.
 return 'auth-v1:'+createHash('sha256').update(ip.slice(0,256)).digest('hex').slice(0,32);
}
