import {currentUser} from '@/lib/auth/server';
import {sellerDashboard,changeSeller,sellerCommand} from '@/lib/live-sellers';
import {sellerPilotEnabled} from '@/lib/live-seller-access';
import {failure,json,rateLimit,RequestError,strictBody} from '@/lib/http';
export const dynamic='force-dynamic';
export const runtime='nodejs';
async function actor(){
 const u=await currentUser();if(!u?.verified)throw new RequestError('Verified beta account required',401);
 const admin=u.role==='admin'||u.role==='founder';
 return {userId:u.userId,host:admin,platformAdmin:admin};
}
export async function GET(){try{
 if(!sellerPilotEnabled())return json({enabled:false});
 const a=await actor();await rateLimit('live-sellers-read:'+a.userId,40);
 return json(await sellerDashboard(a));
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!sellerPilotEnabled())throw new RequestError('Seller pilot is disabled',503);
 const a=await actor(),cmd=await strictBody(req,sellerCommand,2048);
 await rateLimit('live-sellers-command:'+a.userId,15);
 return json(await changeSeller(a,cmd));
}catch(e){return failure(e)}}
