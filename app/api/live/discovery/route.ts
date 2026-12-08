import {currentUser} from '@/lib/auth/server';
import {discoveryEnabled,readDiscovery,changeDiscovery,discoveryCommand} from '@/lib/live-discovery';
import {failure,json,rateLimit,RequestError,strictBody} from '@/lib/http';
export const dynamic='force-dynamic';
export const runtime='nodejs';
async function actor(){
 const u=await currentUser();if(!u?.verified)throw new RequestError('Verified beta account required',401);
 const admin=u.role==='admin'||u.role==='founder';return {userId:u.userId,host:admin,platformAdmin:admin};
}
export async function GET(){try{
 if(!discoveryEnabled())return json({enabled:false});
 const a=await actor();await rateLimit('live-discovery-read:'+a.userId,30);return json(await readDiscovery(a));
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!discoveryEnabled())throw new RequestError('Discovery pilot disabled',503);
 const a=await actor(),cmd=await strictBody(req,discoveryCommand,2048);await rateLimit('live-discovery-command:'+a.userId,25);return json(await changeDiscovery(a,cmd));
}catch(e){return failure(e)}}
