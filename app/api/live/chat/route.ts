import {currentUser} from '@/lib/auth/server';
import {changeChat,readChat,chatCommand,chatPilotEnabled} from '@/lib/live-chat';
import {failure,json,rateLimit,RequestError,strictBody} from '@/lib/http';
import {z} from 'zod';
import {sellerPilotEnabled} from '@/lib/live-seller-access';
export const dynamic='force-dynamic';
export const runtime='nodejs';
async function actor(){
 const u=await currentUser();if(!u?.verified)throw new RequestError('Verified beta account required',401);
 return {userId:u.userId,host:u.role==='admin'||u.role==='founder',sellerPilot:sellerPilotEnabled()};
}
export async function GET(req:Request){try{
 if(!chatPilotEnabled())return json({enabled:false});
 const a=await actor(),room=z.string().uuid().safeParse(new URL(req.url).searchParams.get('room'));
 if(!room.success)throw new RequestError('Invalid practice room');
 await rateLimit('live-chat-read:'+a.userId,45);
 return json(await readChat(a,room.data));
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!chatPilotEnabled())throw new RequestError('Interaction pilot is disabled',503);
 const a=await actor(),cmd=await strictBody(req,chatCommand,2048);
 await rateLimit('live-chat-command:'+a.userId,30);
 return json(await changeChat(a,cmd));
}catch(e){return failure(e)}}
