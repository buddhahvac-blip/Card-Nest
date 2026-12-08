import {currentUser} from '@/lib/auth/server';
import {changeVideo,videoStatus,videoCommand,videoPilotEnabled} from '@/lib/live-video';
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
 if(!videoPilotEnabled())return json({enabled:false,active:false});
 const a=await actor(),room=z.string().uuid().safeParse(new URL(req.url).searchParams.get('room'));
 if(!room.success)throw new RequestError('Invalid practice room');
 await rateLimit('live-video-read:'+a.userId,90);
 return json({enabled:true,...await videoStatus(a,room.data)});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!videoPilotEnabled())throw new RequestError('Video pilot is disabled',503);
 const a=await actor(),cmd=await strictBody(req,videoCommand,65536);
 await rateLimit('live-video-command:'+a.userId,90);
 return json({enabled:true,...await changeVideo(a,cmd)});
}catch(e){return failure(e)}}
