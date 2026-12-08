import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {transaction} from './postgres';
import {RequestError} from './http';
import type {LiveActor} from './live-seller-access';
export const sellerCommand=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('apply'),channelName:z.string().trim().min(3).max(48).regex(/^[a-zA-Z0-9][a-zA-Z0-9 ._-]*$/),category:z.enum(['pokemon','one-piece','other-cards','collectibles']),adultAttested:z.literal(true)}),
 z.strictObject({action:z.literal('review'),sellerId:z.string().min(1).max(180),decision:z.enum(['approved','declined','suspended'])})
]);
export type SellerCommand=z.infer<typeof sellerCommand>;
export type SellerStatus='pending'|'approved'|'declined'|'suspended';
export type SellerProfile={channel_name:string;category:string;status:SellerStatus;submitted_at:string};
export type SellerDashboard={enabled:boolean;admin:boolean;profile:SellerProfile|null;applications:(SellerProfile&{user_id:string})[];rooms:{id:string;title:string;status:string}[]};
async function snapshot(c:any,a:LiveActor):Promise<SellerDashboard>{
 const profile=(await c.query('SELECT channel_name,category,status,submitted_at FROM live_sellers WHERE user_id=$1',[a.userId])).rows[0]||null;
 const applications=a.platformAdmin?(await c.query('SELECT user_id,channel_name,category,status,submitted_at FROM live_sellers ORDER BY submitted_at DESC LIMIT 100')).rows:[];
 const rooms=profile?.status==='approved'||a.platformAdmin?(await c.query('SELECT id,title,status FROM live_rehearsal_rooms WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 30',[a.userId])).rows:[];
 return {enabled:true,admin:!!a.platformAdmin,profile,applications,rooms};
}
export function sellerDashboard(a:LiveActor,run=transaction){return run(c=>snapshot(c,a))}
export async function changeSeller(a:LiveActor,cmd:SellerCommand,run=transaction){return run(async c=>{
 if(cmd.action==='apply'){
  if(a.platformAdmin)throw new RequestError('Platform hosts do not need to apply',409);
  // Lock per account to prevent repeated applications; case-insensitive channel uniqueness.
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[a.userId]);
  const prior=(await c.query('SELECT status FROM live_sellers WHERE user_id=$1 FOR UPDATE',[a.userId])).rows[0];
  if(prior)throw new RequestError('Your existing application is already on file',409);
  const result=await c.query('INSERT INTO live_sellers(user_id,channel_name,category,adult_attested) VALUES($1,$2,$3,true) ON CONFLICT DO NOTHING RETURNING user_id',[a.userId,cmd.channelName,cmd.category]);
  if(!result.rowCount)throw new RequestError('That channel name is unavailable',409);
 }else{
  if(!a.platformAdmin)throw new RequestError('Platform administrator approval required',403);
  const row=(await c.query('SELECT status FROM live_sellers WHERE user_id=$1 FOR UPDATE',[cmd.sellerId])).rows[0];
  if(!row)throw new RequestError('Seller application not found',404);
  if(row.status===cmd.decision)return snapshot(c,a);
  if(cmd.decision==='declined'&&row.status!=='pending')throw new RequestError('Only pending applications can be declined',409);
  if(cmd.decision==='suspended'&&row.status!=='approved')throw new RequestError('Only approved sellers can be suspended',409);
  if(cmd.decision==='approved'&&!['pending','suspended'].includes(row.status))throw new RequestError('Seller is not eligible for this decision',409);
  await c.query('UPDATE live_sellers SET status=$1,reviewed_at=clock_timestamp() WHERE user_id=$2',[cmd.decision,cmd.sellerId]);
  await c.query('INSERT INTO live_seller_reviews(id,seller_id,reviewed_by,decision) VALUES($1,$2,$3,$4)',[randomUUID(),cmd.sellerId,a.userId,cmd.decision]);
  if(cmd.decision==='suspended'){
   const rooms=(await c.query("SELECT id FROM live_rehearsal_rooms WHERE owner_id=$1 AND status<>'ended' ORDER BY id FOR UPDATE",[cmd.sellerId])).rows;
   for(const r of rooms){
    await c.query("UPDATE live_rehearsal_lots SET status='passed' WHERE room_id=$1 AND status IN ('queued','active')",[r.id]);
    await c.query("UPDATE live_rehearsal_rooms SET status='ended' WHERE id=$1",[r.id]);
    await c.query('DELETE FROM live_video_sessions WHERE room_id=$1',[r.id]);
   }
  }
 }
 return snapshot(c,a);
})}
