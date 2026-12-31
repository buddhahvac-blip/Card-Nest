import {createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import type {ActivityQuery} from './nest-mind-activity';
export const alertInput=z.discriminatedUnion('kind',[z.strictObject({kind:z.literal('pair')}),z.strictObject({kind:z.literal('revoke'),deviceId:z.string().uuid()}),z.strictObject({kind:z.literal('read'),alertId:z.string().uuid()})]);
export const hashAlert=(s:string)=>createHash('sha256').update(s).digest('hex');
export async function readOwnerAlerts(q:ActivityQuery,owner:string){const [alerts,devices]=await Promise.all([q('SELECT alert_id,category,priority,title,summary,created_at,reviewed_at FROM nest_mind_pilot.owner_alerts WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50',[owner]),q('SELECT device_id,created_at,revoked_at FROM nest_mind_pilot.owner_alert_devices WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 20',[owner])]);return {alerts:alerts.rows,devices:devices.rows};}
export async function changeOwnerAlerts(q:ActivityQuery,owner:string,input:unknown){const p=alertInput.parse(input);if(p.kind==='pair'){const code=randomBytes(24).toString('base64url');const r=await q(`INSERT INTO nest_mind_pilot.owner_alert_pairings(owner_id,code_hash,expires_at) SELECT owner_id,$2,now()+interval '10 minutes' FROM nest_mind_pilot.controls WHERE owner_id=$1 AND NOT paused RETURNING 1 AS recorded`,[owner,hashAlert(code)]);return r.rows.length?{recorded:true,code,expiresInMinutes:10}:{recorded:false}}
 if(p.kind==='revoke'){const r=await q('UPDATE nest_mind_pilot.owner_alert_devices SET revoked_at=now() WHERE owner_id=$1 AND device_id=$2 AND revoked_at IS NULL RETURNING device_id',[owner,p.deviceId]);return {recorded:r.rows.length===1}}
 const r=await q('UPDATE nest_mind_pilot.owner_alerts SET reviewed_at=COALESCE(reviewed_at,now()) WHERE owner_id=$1 AND alert_id=$2 RETURNING alert_id',[owner,p.alertId]);return {recorded:r.rows.length===1};
}
