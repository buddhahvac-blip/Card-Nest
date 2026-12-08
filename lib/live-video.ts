import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {transaction} from './postgres';
import {RequestError} from './http';
import {resolveLiveActor} from './live-seller-access';
import {sharedPracticeEnabled,type RoomActor} from './live-room';
const uuid=z.string().uuid(),sdp=z.string().min(10).max(20000).refine(s=>s.startsWith('v=0')&&s.includes('m=video')&&!s.includes('m=application'));
export const videoCommand=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('start'),room:uuid}),
 z.strictObject({action:z.literal('stop'),room:uuid,generation:uuid}),
 z.strictObject({action:z.literal('hostPoll'),room:uuid,generation:uuid}),
 z.strictObject({action:z.literal('offer'),room:uuid,generation:uuid,peer:uuid,sdp}),
 z.strictObject({action:z.literal('answer'),room:uuid,generation:uuid,peer:uuid,sdp}),
 z.strictObject({action:z.literal('viewerPoll'),room:uuid,generation:uuid,peer:uuid}),
 z.strictObject({action:z.literal('leave'),room:uuid,generation:uuid,peer:uuid})
]);
export type VideoCommand=z.infer<typeof videoCommand>;
export function videoPilotEnabled(env:Record<string,string|undefined>=process.env){return sharedPracticeEnabled(env)&&env.HATCH_FOIL_VIDEO_PILOT_ENABLED==='true'}
const offline={active:false as const};
async function context(c:any,actor:RoomActor,id:string){
 const room=(await c.query('SELECT owner_id,status FROM live_rehearsal_rooms WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!room)throw new RequestError('Room not found',404);
 // Room-scoped lease cleanup does not retain a stopped or expired SDP session.
 await c.query('DELETE FROM live_video_sessions WHERE room_id=$1 AND (expires_at<=clock_timestamp() OR $2::text<>\'rehearsing\')',[id,room.status]);
 await c.query('DELETE FROM live_video_peers WHERE room_id=$1 AND expires_at<=clock_timestamp()',[id]);
 const session=(await c.query('SELECT generation FROM live_video_sessions WHERE room_id=$1',[id])).rows[0];
 return {room,session,host:actor.host&&room.owner_id===actor.userId};
}
export async function videoStatus(actor:RoomActor,roomId:string,run=transaction){return run(async c=>{
 actor=await resolveLiveActor(c,actor);
 const {session,host}=await context(c,actor,roomId);
 return {...(session?{active:true,generation:session.generation}:offline),host};
})}
export async function changeVideo(actor:RoomActor,cmd:VideoCommand,run=transaction){return run(async c=>{
 actor=await resolveLiveActor(c,actor);
 const {room,session,host}=await context(c,actor,cmd.room);
 const hostAction=['start','stop','hostPoll','answer'].includes(cmd.action);
 if(hostAction&&!host)throw new RequestError('Only the room host can publish video',403);
 if(!hostAction&&room.owner_id===actor.userId)throw new RequestError('Use a separate verified viewer account',403);
 if(cmd.action==='start'){
  if(room.status!=='rehearsing')throw new RequestError('Start the practice show first',409);
  if(session)throw new RequestError('Another host session is active; stop it or wait for its lease to expire',409);
  const generation=randomUUID();
  await c.query("INSERT INTO live_video_sessions(room_id,generation,expires_at) VALUES($1,$2,clock_timestamp()+interval '30 seconds')",[cmd.room,generation]);
  return {active:true,generation};
 }
 if(!session||session.generation!==cmd.generation)return offline;
 if(cmd.action==='stop'){
  await c.query('DELETE FROM live_video_sessions WHERE room_id=$1',[cmd.room]);return offline;
 }
 if(cmd.action==='hostPoll'){
  await c.query("UPDATE live_video_sessions SET expires_at=clock_timestamp()+interval '30 seconds' WHERE room_id=$1",[cmd.room]);
  const peers=(await c.query('SELECT id,offer,(answer IS NOT NULL) AS answered FROM live_video_peers WHERE room_id=$1 ORDER BY id',[cmd.room])).rows;
  return {active:true,generation:cmd.generation,peers};
 }
 if(cmd.action==='offer'){
  const prior=(await c.query('SELECT id,offer FROM live_video_peers WHERE room_id=$1 AND viewer_id=$2',[cmd.room,actor.userId])).rows[0];
  if(prior&&prior.id===cmd.peer&&prior.offer===cmd.sdp)return {active:true,generation:cmd.generation};
  if(prior)throw new RequestError('A viewer session is already active; leave or wait for it to expire',409);
  const count=(await c.query('SELECT count(*)::int AS count FROM live_video_peers WHERE room_id=$1',[cmd.room])).rows[0].count;
  if(count>=3)throw new RequestError('The private pilot supports at most three viewers',409);
  await c.query("INSERT INTO live_video_peers(id,room_id,viewer_id,offer,expires_at) VALUES($1,$2,$3,$4,clock_timestamp()+interval '30 seconds')",[cmd.peer,cmd.room,actor.userId,cmd.sdp]);
  return {active:true,generation:cmd.generation};
 }
 if(cmd.action==='answer'){
  const r=await c.query('UPDATE live_video_peers SET answer=$1 WHERE id=$2 AND room_id=$3 AND answer IS NULL RETURNING id',[cmd.sdp,cmd.peer,cmd.room]);
  if(!r.rowCount){const prior=(await c.query('SELECT answer FROM live_video_peers WHERE id=$1 AND room_id=$2',[cmd.peer,cmd.room])).rows[0];if(prior?.answer!==cmd.sdp)throw new RequestError('Viewer request no longer available',409)}
  return {active:true,generation:cmd.generation};
 }
 if(cmd.action==='leave'){
  await c.query('DELETE FROM live_video_peers WHERE id=$1 AND room_id=$2 AND viewer_id=$3',[cmd.peer,cmd.room,actor.userId]);return offline;
 }
 if(cmd.action==='viewerPoll'){
  const r=await c.query("UPDATE live_video_peers SET expires_at=clock_timestamp()+interval '30 seconds' WHERE id=$1 AND room_id=$2 AND viewer_id=$3 RETURNING answer",[cmd.peer,cmd.room,actor.userId]);
  if(!r.rowCount)return offline;
  return {active:true,generation:cmd.generation,answer:r.rows[0].answer};
 }
 return offline;
})}
