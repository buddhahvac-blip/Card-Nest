import {currentUser} from '@/lib/auth/server';
import {changeRoom,readRoom,roomCommand,sharedPracticeEnabled, type RoomActor} from '@/lib/live-room';
import {failure,json,rateLimit,RequestError,strictBody} from '@/lib/http';
import {z} from 'zod';
import {sellerPilotEnabled,resolveLiveActor} from '@/lib/live-seller-access';
import {transaction} from '@/lib/postgres';
export const dynamic='force-dynamic';
export const runtime='nodejs';

async function actor():Promise<RoomActor>{
 const u=await currentUser();
 if(!u||!u.verified)throw new RequestError('Sign in with a verified beta account to join shared rehearsals',401);
 return {userId:u.userId,host:u.role==='admin'||u.role==='founder',sellerPilot:sellerPilotEnabled()};
}
export async function GET(req:Request){try{
 if(!sharedPracticeEnabled())return json({enabled:false});
 const a=await actor(),room=new URL(req.url).searchParams.get('room');
 if(!room)return json({enabled:true,canHost:(await transaction(c=>resolveLiveActor(c,a))).host});
 if(!z.string().uuid().safeParse(room).success)throw new RequestError('Invalid practice room');
 await rateLimit('live-practice-read:'+a.userId,90);
 return json({enabled:true,view:await readRoom(a,room)});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!sharedPracticeEnabled())throw new RequestError('Shared practice is disabled',503);
 const a=await actor();const cmd=await strictBody(req,roomCommand,4096);
 await rateLimit('live-practice-command:'+a.userId,60);
 return json({enabled:true,view:await changeRoom(a,cmd)});
}catch(e){return failure(e)}}
