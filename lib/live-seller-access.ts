// Separate authorization from platform roles. Disabled independently of practice hosting.
export type LiveActor={userId:string;host:boolean;sellerPilot?:boolean;platformAdmin?:boolean};
export function sellerPilotEnabled(env:Record<string,string|undefined>=process.env){
 return env.HATCH_FOIL_PRACTICE_ENABLED==='true'&&env.HATCH_FOIL_SELLER_PILOT_ENABLED==='true';
}
/** Lock authorization before any room lock. Suspension uses the same lock ordering. */
export async function resolveLiveActor(c:any,actor:LiveActor):Promise<LiveActor>{
 if(!actor.sellerPilot||actor.host)return actor;
 const seller=(await c.query('SELECT status FROM live_sellers WHERE user_id=$1 FOR SHARE',[actor.userId])).rows[0];
 return {...actor,host:seller?.status==='approved'};
}
