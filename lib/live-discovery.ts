import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {RequestError} from './http';
import {transaction} from './postgres';
import {sellerPilotEnabled,type LiveActor} from './live-seller-access';
const category=z.enum(['pokemon','one-piece','other-cards','collectibles']),uuid=z.string().uuid();
export const discoveryCommand=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('schedule'),title:z.string().trim().min(3).max(80),category,startsAt:z.string().datetime()}),
 z.strictObject({action:z.literal('review'),id:uuid,decision:z.enum(['approved','declined'])}),
 z.strictObject({action:z.literal('cancel'),id:uuid}),
 z.strictObject({action:z.literal('bookmark'),id:uuid,saved:z.boolean()})
]);
export type DiscoveryCommand=z.infer<typeof discoveryCommand>;
export type ShowListing={id:string;channel_name:string;category:string;title:string;starts_at:string;status:string;saved:boolean};
export type DiscoveryView={enabled:boolean;canSchedule:boolean;admin:boolean;shows:ShowListing[];mine:ShowListing[];pending:ShowListing[]};
export function discoveryEnabled(env:Record<string,string|undefined>=process.env){return sellerPilotEnabled(env)&&env.HATCH_FOIL_DISCOVERY_PILOT_ENABLED==='true'}
const eligible="(l.first_party OR EXISTS(SELECT 1 FROM live_sellers s WHERE s.user_id=l.owner_id AND s.status='approved' AND s.reviewed_at<=l.created_at))";
async function read(c:any,a:LiveActor):Promise<DiscoveryView>{
 const seller=(await c.query("SELECT channel_name FROM live_sellers WHERE user_id=$1 AND status='approved'",[a.userId])).rows[0];
 const fields="l.id,l.channel_name,l.category,l.title,l.starts_at,l.status,EXISTS(SELECT 1 FROM live_show_bookmarks b WHERE b.listing_id=l.id AND b.user_id=$1) AS saved";
 const shows=(await c.query("SELECT "+fields+" FROM live_show_listings l WHERE l.status='approved' AND l.starts_at>clock_timestamp() AND "+eligible+" ORDER BY l.starts_at,l.id LIMIT 100",[a.userId])).rows;
 const mine=(await c.query("SELECT "+fields+" FROM live_show_listings l WHERE l.owner_id=$1 ORDER BY l.starts_at DESC LIMIT 30",[a.userId])).rows;
 const pending=a.platformAdmin?(await c.query("SELECT "+fields+" FROM live_show_listings l WHERE l.status='pending' AND l.starts_at>clock_timestamp() AND "+eligible+" ORDER BY l.starts_at LIMIT 100",[a.userId])).rows:[];
 return {enabled:true,admin:!!a.platformAdmin,canSchedule:!!a.platformAdmin||!!seller,shows,mine,pending};
}
export function readDiscovery(a:LiveActor,run=transaction){return run(c=>read(c,a))}
export function changeDiscovery(a:LiveActor,cmd:DiscoveryCommand,run=transaction){return run(async c=>{
 if(cmd.action==='schedule'){
  const seller=(await c.query("SELECT channel_name FROM live_sellers WHERE user_id=$1 AND status='approved' FOR SHARE",[a.userId])).rows[0];
  if(!seller&&!a.platformAdmin)throw new RequestError('Approved practice seller required',403);
  await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[a.userId]);
  const times=(await c.query("SELECT $1::timestamptz>clock_timestamp()+interval '5 minutes' AND $1::timestamptz<clock_timestamp()+interval '90 days' AS valid",[cmd.startsAt])).rows[0];
  if(!times.valid)throw new RequestError('Schedule between 5 minutes and 90 days from now',409);
  const count=(await c.query("SELECT count(*)::int AS n FROM live_show_listings WHERE owner_id=$1 AND status IN ('pending','approved') AND starts_at>clock_timestamp()",[a.userId])).rows[0].n;
  if(count>=20)throw new RequestError('Cancel a listing before scheduling another',409);
  await c.query('INSERT INTO live_show_listings(id,owner_id,channel_name,category,title,starts_at,first_party) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),a.userId,a.platformAdmin?'Hatch Foil':seller.channel_name,cmd.category,cmd.title,cmd.startsAt,!!a.platformAdmin]);
 }else{
  if(cmd.action==='bookmark')await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['bookmark:'+a.userId]);
  const l=(await c.query("SELECT * FROM live_show_listings WHERE id=$1 FOR UPDATE",[cmd.id])).rows[0];
  if(!l)throw new RequestError('Show not found',404);
  if(cmd.action==='review'){
   if(!a.platformAdmin)throw new RequestError('Platform review required',403);
   const valid=(await c.query("SELECT 1 FROM live_show_listings l WHERE l.id=$1 AND l.status='pending' AND l.starts_at>clock_timestamp() AND "+eligible,[cmd.id])).rows[0];
   if(!valid)throw new RequestError('Listing cannot be reviewed',409);
   await c.query('UPDATE live_show_listings SET status=$1 WHERE id=$2',[cmd.decision,cmd.id]);
  }else if(cmd.action==='cancel'){
   if(!a.platformAdmin&&a.userId!==l.owner_id)throw new RequestError('Only the listing owner or platform may cancel',403);
   await c.query("UPDATE live_show_listings SET status='cancelled' WHERE id=$1 AND status IN ('pending','approved')",[cmd.id]);
  }else if(cmd.saved){
   const visible=(await c.query("SELECT 1 FROM live_show_listings l WHERE l.id=$1 AND l.status='approved' AND l.starts_at>clock_timestamp() AND "+eligible,[cmd.id])).rows[0];
   if(!visible)throw new RequestError('Show is no longer listed',409);
   const n=(await c.query('SELECT count(*)::int AS n FROM live_show_bookmarks WHERE user_id=$1',[a.userId])).rows[0].n;
   if(n>=500&&!(await c.query('SELECT 1 FROM live_show_bookmarks WHERE user_id=$1 AND listing_id=$2',[a.userId,cmd.id])).rows[0])throw new RequestError('Bookmark limit reached',409);
   await c.query('INSERT INTO live_show_bookmarks(user_id,listing_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[a.userId,cmd.id]);
  }else await c.query('DELETE FROM live_show_bookmarks WHERE user_id=$1 AND listing_id=$2',[a.userId,cmd.id]);
 }
 return read(c,a);
})}
