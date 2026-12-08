import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {transaction} from './postgres';
import {RequestError} from './http';
import {resolveLiveActor} from './live-seller-access';
import {sharedPracticeEnabled,type RoomActor} from './live-room';
import {chatPhrases,viewerPhrases,hostPhrases,type ChatView} from './live-chat-view';
const uuid=z.string().uuid();
const phrase=z.enum(['hello','thanks','closer','condition','next','nice','welcome','details','queue','break']);
export const chatCommand=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('setOpen'),room:uuid,open:z.boolean()}),
 z.strictObject({action:z.literal('send'),room:uuid,phrase}),
 z.strictObject({action:z.literal('report'),room:uuid,message:uuid}),
 z.strictObject({action:z.literal('hide'),room:uuid,message:uuid}),
 z.strictObject({action:z.literal('mute'),room:uuid,message:uuid}),
 z.strictObject({action:z.literal('unmute'),room:uuid,message:uuid})
]);
export type ChatCommand=z.infer<typeof chatCommand>;
export function chatPilotEnabled(env:Record<string,string|undefined>=process.env){return sharedPracticeEnabled(env)&&env.HATCH_FOIL_CHAT_PILOT_ENABLED==='true'}
async function context(c:any,actor:RoomActor,id:string){
 const room=(await c.query('SELECT owner_id,status FROM live_rehearsal_rooms WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!room)throw new RequestError('Practice room not found',404);
 const host=actor.host&&room.owner_id===actor.userId;
 const enabled=(await c.query('SELECT enabled FROM live_chat_settings WHERE room_id=$1',[id])).rows[0]?.enabled===true;
 const member=(await c.query('SELECT muted FROM live_chat_members WHERE room_id=$1 AND user_id=$2',[id,actor.userId])).rows[0];
 return {room,host,open:enabled&&room.status==='rehearsing',muted:member?.muted===true};
}
async function snapshot(c:any,actor:RoomActor,id:string):Promise<ChatView>{
 const {room,host,open,muted}=await context(c,actor,id);
 // Ended room history is available only to its host; viewer reports never disclose reporter IDs.
 const messages=room.status==='ended'&&!host?[]:(await c.query(
  'SELECT m.id,m.phrase,m.sender_id,m.hidden,m.created_at,u.alias,(SELECT count(*)::int FROM live_chat_reports r WHERE r.message_id=m.id) AS reports FROM live_chat_messages m JOIN live_chat_members u ON u.room_id=m.room_id AND u.user_id=m.sender_id WHERE m.room_id=$1 AND ($2::boolean OR NOT m.hidden) ORDER BY m.created_at DESC,m.id DESC LIMIT 60',[id,host])).rows;
 return {enabled:true,host,open,muted,ended:room.status==='ended',messages:messages.reverse().map((m:any)=>({id:m.id,phrase:m.phrase,label:m.sender_id===room.owner_id?'Host':'Collector '+m.alias.slice(0,6).toUpperCase(),mine:m.sender_id===actor.userId,created_at:new Date(m.created_at).toISOString(),hidden:m.hidden,reports:host?m.reports:0}))};
}
export async function readChat(actor:RoomActor,id:string,run=transaction){return run(async c=>snapshot(c,await resolveLiveActor(c,actor),id))}
export async function changeChat(actor:RoomActor,cmd:ChatCommand,run=transaction){return run(async c=>{
 actor=await resolveLiveActor(c,actor);
 const {room,host,open,muted}=await context(c,actor,cmd.room);
 if(room.status!=='rehearsing')throw new RequestError('Interaction requires an active practice show',409);
 if(['setOpen','hide','mute','unmute'].includes(cmd.action)&&!host)throw new RequestError('Host moderation access required',403);
 if(cmd.action==='setOpen'){
  await c.query('INSERT INTO live_chat_settings(room_id,enabled) VALUES($1,$2) ON CONFLICT(room_id) DO UPDATE SET enabled=EXCLUDED.enabled',[cmd.room,cmd.open]);
 }else if(cmd.action==='send'){
  if(!open||muted)throw new RequestError('Interaction is paused or muted',409);
  if(!Object.hasOwn(chatPhrases,cmd.phrase)||!Object.hasOwn(host?hostPhrases:viewerPhrases,cmd.phrase))throw new RequestError('This phrase is not available to your role',403);
  if(room.owner_id===actor.userId&&!host)throw new RequestError('Host access required',403);
  const recent=(await c.query("SELECT 1 FROM live_chat_messages WHERE room_id=$1 AND sender_id=$2 AND created_at>clock_timestamp()-interval '5 seconds' LIMIT 1",[cmd.room,actor.userId])).rows[0];
  if(recent)throw new RequestError('Please wait five seconds between messages',429);
  const total=(await c.query('SELECT count(*)::int AS count FROM live_chat_messages WHERE room_id=$1',[cmd.room])).rows[0].count;
  if(total>=300)throw new RequestError('This practice room has reached its message limit',409);
  await c.query('INSERT INTO live_chat_members(room_id,user_id,alias) VALUES($1,$2,$3) ON CONFLICT(room_id,user_id) DO NOTHING',[cmd.room,actor.userId,randomUUID()]);
  await c.query('INSERT INTO live_chat_messages(id,room_id,sender_id,phrase) VALUES($1,$2,$3,$4)',[randomUUID(),cmd.room,actor.userId,cmd.phrase]);
 }else{
  const message=(await c.query('SELECT sender_id,hidden FROM live_chat_messages WHERE room_id=$1 AND id=$2',[cmd.room,cmd.message])).rows[0];
  if(!message)throw new RequestError('Message not found',404);
  if(cmd.action==='report'){
   if(message.hidden||message.sender_id===actor.userId)throw new RequestError('This message cannot be reported',409);
   await c.query('INSERT INTO live_chat_reports(message_id,reporter_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[cmd.message,actor.userId]);
  }else if(cmd.action==='hide'){
   await c.query('UPDATE live_chat_messages SET hidden=true WHERE id=$1 AND room_id=$2',[cmd.message,cmd.room]);
  }else{
   if(message.sender_id===room.owner_id)throw new RequestError('Cannot mute the room host',409);
   await c.query('UPDATE live_chat_members SET muted=$1 WHERE room_id=$2 AND user_id=$3',[cmd.action==='mute',cmd.room,message.sender_id]);
  }
 }
 return snapshot(c,actor,cmd.room);
})}
