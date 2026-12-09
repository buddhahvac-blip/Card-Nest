import {packDefinitions,previewDropVersion} from './catalog';

export type FreePackClaim={pack:string;status:string;entitlementId:string;opening: {id:string;pack:string;cards:string[];created:string}|null};

/** Preserve the existing per-account, per-pack, per-release grant identity. */
export function previewGrantKey(userId:string,pack:string){
 return packDefinitions.some(p=>p.id===pack)?`preview:${previewDropVersion}:${userId}:${pack}`:`preview:${userId}:${pack}`;
}

export function freePackAction({claim,available,signedIn,signupsEnabled}:{claim?:FreePackClaim;available:boolean;signedIn:boolean;signupsEnabled:boolean}){
 if(claim?.opening)return 'replay';
 if(!available)return 'unavailable';
 if(!signedIn)return signupsEnabled?'signup':'signin';
 if(claim?.status==='unopened')return 'open';
 if(claim)return 'unavailable';
 return 'claim';
}

const practiceRoomCode=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validPracticeRoom=(room:string|null):room is string=>!!room&&practiceRoomCode.test(room);

export function authReturnQuery(next:string|null,room:string|null=null){
 if(!['packs','live-discover','live-sellers','live-practice'].includes(next??''))return '';
 const params=new URLSearchParams({next:next!});
 if(next==='live-practice'&&validPracticeRoom(room))params.set('room',room);
 return '?'+params.toString();
}

export function authDestination(next:string|null,room:string|null=null){
 if(next==='packs')return '/#packs';
 if(next==='live-discover')return '/live/discover';
 if(next==='live-sellers')return '/live/sellers';
 if(next==='live-practice')return '/live/practice'+(validPracticeRoom(room)?'?room='+encodeURIComponent(room):'');
 return '/#My%20Nest';
}

export function freePackStatusRequest(userId:string){
 return {sql:`SELECT e.pack_id AS pack,e.status,e.id AS "entitlementId",
  CASE WHEN o.id IS NOT NULL THEN json_build_object('id',o.id,'pack',o.pack,'cards',o.cards,'created',o.created) ELSE NULL END AS opening
  FROM entitlements e LEFT JOIN openings o ON o.entitlement_id=e.id AND o.user_id=e.user_id
  WHERE e.user_id=$1 AND e.grant_key=ANY($2::text[])`,
  params:[userId,packDefinitions.map(p=>previewGrantKey(userId,p.id))]};
}
