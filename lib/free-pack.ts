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

export function authDestination(next:string|null){
 return next==='packs'?'/#packs':'/#My%20Nest';
}

export function freePackStatusRequest(userId:string){
 return {sql:`SELECT e.pack_id AS pack,e.status,e.id AS "entitlementId",
  CASE WHEN o.id IS NOT NULL THEN json_build_object('id',o.id,'pack',o.pack,'cards',o.cards,'created',o.created) ELSE NULL END AS opening
  FROM entitlements e LEFT JOIN openings o ON o.entitlement_id=e.id AND o.user_id=e.user_id
  WHERE e.user_id=$1 AND e.grant_key=ANY($2::text[])`,
  params:[userId,packDefinitions.map(p=>previewGrantKey(userId,p.id))]};
}
