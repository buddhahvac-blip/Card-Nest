import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {transaction} from './postgres';
import {RequestError} from './http';
import {resolveLiveActor,type LiveActor} from './live-seller-access';

const uuid=z.string().uuid(),title=z.string().trim().min(2).max(100),cents=z.number().int().min(100).max(10000000);
export const roomCommand=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('create'),title}),
 z.strictObject({action:z.literal('begin'),room:uuid}),
 z.strictObject({action:z.literal('add'),room:uuid,name:title,kind:z.enum(['fixed','auction']),startCents:cents,duration:z.number().int().min(15).max(180)}),
 z.strictObject({action:z.literal('feature'),room:uuid,lot:uuid}),
 z.strictObject({action:z.literal('bid'),room:uuid,lot:uuid,amountCents:cents,requestKey:uuid}),
 z.strictObject({action:z.literal('pass'),room:uuid,lot:uuid}),
 z.strictObject({action:z.literal('end'),room:uuid})
]);
export type RoomCommand=z.infer<typeof roomCommand>;
export type RoomActor=LiveActor;
export function sharedPracticeEnabled(env:Record<string,string|undefined>=process.env){return env.HATCH_FOIL_PRACTICE_ENABLED==='true'}
import {nextPracticeBid,type RoomView} from './live-room-view';
async function lockedRoom(c:any,id:string){
 const room=(await c.query('SELECT * FROM live_rehearsal_rooms WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!room)throw new RequestError('Practice room not found',404);
 return room;
}
/** Lazy, server-clock closure; persisted on each room operation, not a browser timer. */
async function closeExpired(c:any,id:string){
 await c.query("UPDATE live_rehearsal_lots SET status=CASE WHEN high_user_id IS NULL THEN 'passed' ELSE 'complete' END WHERE room_id=$1 AND status='active' AND ends_at<=clock_timestamp()",[id]);
}
async function snapshot(c:any,room:any,actor:RoomActor):Promise<RoomView>{
 const rows=(await c.query('SELECT id,name,kind,start_cents,duration_seconds,status,ends_at,high_cents,high_user_id FROM live_rehearsal_lots WHERE room_id=$1 ORDER BY created_at,id',[room.id])).rows;
 const serverTime=(await c.query('SELECT clock_timestamp() AS now')).rows[0].now;
 const channelName=actor.sellerPilot?(await c.query("SELECT channel_name FROM live_sellers WHERE user_id=$1 AND status='approved'",[room.owner_id])).rows[0]?.channel_name:undefined;
 return {id:room.id,title:room.title,status:room.status,channelName,isHost:actor.host&&room.owner_id===actor.userId,serverTime:new Date(serverTime).toISOString(),practiceOnly:true,lots:rows.map(({high_user_id,...lot}:any)=>({...lot,ends_at:lot.ends_at?new Date(lot.ends_at).toISOString():null,yourHighBid:high_user_id===actor.userId}))};
}
export async function readRoom(actor:RoomActor,id:string,run=transaction){
 return run(async c=>{actor=await resolveLiveActor(c,actor);const room=await lockedRoom(c,id);await closeExpired(c,id);return snapshot(c,room,actor)});
}
export async function changeRoom(actor:RoomActor,cmd:RoomCommand,run=transaction){
 return run(async c=>{
  actor=await resolveLiveActor(c,actor);
  if(cmd.action==='create'){
   if(!actor.host)throw new RequestError('Approved host access required',403);
   // Lock per host to prevent concurrent creation from bypassing the room limit.
   await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[actor.userId]);
   const count=(await c.query("SELECT count(*)::int AS count FROM live_rehearsal_rooms WHERE owner_id=$1 AND status<>'ended'",[actor.userId])).rows[0].count;
   if(count>=10)throw new RequestError('End a practice room before creating another',409);
   const room=(await c.query('INSERT INTO live_rehearsal_rooms(id,owner_id,title) VALUES($1,$2,$3) RETURNING *',[randomUUID(),actor.userId,cmd.title])).rows[0];
   return snapshot(c,room,actor);
  }
  const room=await lockedRoom(c,cmd.room);
  const isHost=actor.host&&room.owner_id===actor.userId;
  if(cmd.action!=='bid'&&!isHost)throw new RequestError('Room host access required',403);
  await closeExpired(c,room.id);
  // A retried request must return the saved result even after the lot has closed.
  if(cmd.action==='bid'){
   if(room.owner_id===actor.userId)throw new RequestError('Hosts cannot bid in their own practice room',403);
   const existing=(await c.query('SELECT b.amount_cents FROM live_rehearsal_bids b JOIN live_rehearsal_lots l ON l.id=b.lot_id WHERE l.room_id=$1 AND b.lot_id=$2 AND b.bidder_id=$3 AND b.request_key=$4',[room.id,cmd.lot,actor.userId,cmd.requestKey])).rows[0];
   if(existing){if(existing.amount_cents!==cmd.amountCents)throw new RequestError('Practice request was already used with a different amount',409);return snapshot(c,room,actor)}
   if(room.status!=='rehearsing')throw new RequestError('The practice show is not active',409);
   const lot=(await c.query("SELECT * FROM live_rehearsal_lots WHERE id=$1 AND room_id=$2 AND status='active' AND ends_at>clock_timestamp()",[cmd.lot,room.id])).rows[0];
   if(!lot)throw new RequestError('This practice lot has closed',409);
   const amount=nextPracticeBid(lot);
   if(amount===null||cmd.amountCents!==amount)throw new RequestError('Practice price changed; refresh before trying again',409);
   // Server checks the close time again at the write, inside the locked transaction.
   const result=await c.query("UPDATE live_rehearsal_lots SET high_cents=$1,high_user_id=$2,status=CASE WHEN kind='fixed' THEN 'complete' ELSE status END WHERE id=$3 AND status='active' AND ends_at>clock_timestamp() RETURNING id",[amount,actor.userId,lot.id]);
   if(!result.rowCount)throw new RequestError('This practice lot has closed',409);
   await c.query('INSERT INTO live_rehearsal_bids(id,lot_id,bidder_id,amount_cents,request_key) VALUES($1,$2,$3,$4,$5)',[randomUUID(),lot.id,actor.userId,amount,cmd.requestKey]);
   return snapshot(c,room,actor);
  }
  if(room.status==='ended')throw new RequestError('This practice show has ended',409);
  if(cmd.action==='add'){
   const count=(await c.query('SELECT count(*)::int AS count FROM live_rehearsal_lots WHERE room_id=$1',[room.id])).rows[0].count;
   if(count>=100)throw new RequestError('Practice room is limited to 100 lots',409);
   await c.query('INSERT INTO live_rehearsal_lots(id,room_id,name,kind,start_cents,duration_seconds) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),room.id,cmd.name,cmd.kind,cmd.startCents,cmd.duration]);
  }else if(cmd.action==='begin'){
   if(room.status!=='scheduled')throw new RequestError('Show already started',409);
   await c.query("UPDATE live_rehearsal_rooms SET status='rehearsing' WHERE id=$1",[room.id]);room.status='rehearsing';
  }else if(cmd.action==='feature'){
   if(room.status!=='rehearsing')throw new RequestError('Start the practice show first',409);
   if((await c.query("SELECT id FROM live_rehearsal_lots WHERE room_id=$1 AND status='active'",[room.id])).rows.length)throw new RequestError('Wait for the active lot to finish or pass it',409);
   const r=await c.query("UPDATE live_rehearsal_lots SET status='active',ends_at=clock_timestamp()+duration_seconds*interval '1 second' WHERE id=$1 AND room_id=$2 AND status='queued' RETURNING id",[cmd.lot,room.id]);
   if(!r.rowCount)throw new RequestError('Lot is not queued in this room',409);
  }else if(cmd.action==='pass'){
   const r=await c.query("UPDATE live_rehearsal_lots SET status='passed' WHERE id=$1 AND room_id=$2 AND status IN ('queued','active') RETURNING id",[cmd.lot,room.id]);
   if(!r.rowCount)throw new RequestError('Lot cannot be passed',409);
  }else if(cmd.action==='end'){
   await c.query("UPDATE live_rehearsal_lots SET status='passed' WHERE room_id=$1 AND status IN ('queued','active')",[room.id]);
   await c.query("UPDATE live_rehearsal_rooms SET status='ended' WHERE id=$1",[room.id]);room.status='ended';
  }
  return snapshot(c,room,actor);
 });
}
