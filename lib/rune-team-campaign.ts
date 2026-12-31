import {randomUUID} from 'node:crypto';
import {RUNE_DUNGEON_FLOORS,isRuneFloorUnlocked,runeUnlockedFloors,dungeonEnemyRotations,dungeonRotationKey} from './rune-dungeon';
import {seasonManifest} from './season-manifest';
import commonArt from '../data/common-master-art.json';
import {teamBattleStart,teamResolve,type TeamState,type TeamCommand} from './rune-team-battle';

export class CampaignError extends Error{constructor(message:string,public status=400){super(message)}}
type Sql={query:(sql:string,params?:any[])=>Promise<{rows:any[]}>};
export type CampaignBattle={id:string;revision:number;state:TeamState};
export type CampaignProgress={cleared:number[];unlocked:number[];battle:CampaignBattle|null};
const roster=seasonManifest.filter(c=>Object.hasOwn(commonArt,c.id));
const allowed=new Set(roster.map(c=>c.id));
function toBattle(row:any):CampaignBattle{return{id:String(row.id),revision:Number(row.revision),state:typeof row.state==='string'?JSON.parse(row.state):row.state};}
async function clears(c:Sql,user:string){return (await c.query('SELECT floor FROM rune_team_campaign_clears WHERE user_id=$1 ORDER BY floor',[user])).rows.map(row=>Number(row.floor));}
export async function readTeamCampaign(c:Sql,user:string):Promise<CampaignProgress>{
 const completed=await clears(c,user);
 const active=(await c.query("SELECT id,revision,state FROM rune_team_campaign_battles WHERE user_id=$1 AND status='playing' AND expires_at>now() ORDER BY updated_at DESC LIMIT 1",[user])).rows[0];
 return{cleared:completed,unlocked:runeUnlockedFloors(new Set(completed)),battle:active?toBattle(active):null};
}
/** Owner-bound, server-generated encounters use only the shipped free roster. */
export async function startTeamCampaign(c:Sql,user:string,floor:number,ids:readonly string[],rotation=dungeonRotationKey()):Promise<CampaignBattle>{
 if(!Number.isInteger(floor)||!RUNE_DUNGEON_FLOORS.some(f=>f.floor===floor))throw new CampaignError('Unknown Dungeon level');
 if(ids.length!==3||new Set(ids).size!==3||ids.some(id=>!allowed.has(id)))throw new CampaignError('Select three distinct battle-ready Guardians');
 // Serializes starts for the same owner, independent of legacy dungeon progression.
 await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
 if(!isRuneFloorUnlocked(floor,new Set(await clears(c,user))))throw new CampaignError('Clear the earlier levels in this world first.',409);
 // Abandon older unfinished attempts; a refresh can resume the newest saved round.
 await c.query("UPDATE rune_team_campaign_battles SET status='abandoned',updated_at=now() WHERE user_id=$1 AND status='playing'",[user]);
 const state=teamBattleStart(floor,ids,dungeonEnemyRotations(roster,rotation)[String(floor)]),id=randomUUID();
 await c.query('INSERT INTO rune_team_campaign_battles(id,user_id,floor,revision,state,status) VALUES($1,$2,$3,0,$4::jsonb,$5)',[id,user,floor,JSON.stringify(state),'playing']);
 return{id,revision:0,state};
}
/** Only the server computes damage, wins, and unlocks. Row locking + revision rejects duplicate rounds. */
export async function advanceTeamCampaign(c:Sql,user:string,id:string,revision:number,commands:readonly TeamCommand[]):Promise<{battle:CampaignBattle;cleared:number[];unlocked:number[]}>{
 await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user]);
 const row=(await c.query("SELECT id,revision,state,status,floor FROM rune_team_campaign_battles WHERE id=$1 AND user_id=$2 AND expires_at>now() FOR UPDATE",[id,user])).rows[0];
 if(!row)throw new CampaignError('Your battle has expired or was not found.',404);
 if(row.status!=='playing'||Number(row.revision)!==revision)throw new CampaignError('That round has already changed. Reopen your current battle.',409);
 const current=toBattle(row);
 if(current.state.round>100)throw new CampaignError('This encounter exceeded its safety limit. Retry with another strategy.',409);
 let next:TeamState;
 try{next=teamResolve(current.state,commands)}catch{throw new CampaignError('Choose one valid skill and target for every living Guardian.')}
 const nextRevision=revision+1;
 await c.query('UPDATE rune_team_campaign_battles SET revision=$2,state=$3::jsonb,status=$4,updated_at=now() WHERE id=$1',[id,nextRevision,JSON.stringify(next),next.status]);
 if(next.status==='won'){
  // Never grant Rune Energy, pack entitlements, or paid rewards in this separate campaign.
  if(!isRuneFloorUnlocked(Number(row.floor),new Set(await clears(c,user))))throw new CampaignError('The previous level must be cleared first.',409);
  await c.query('INSERT INTO rune_team_campaign_clears(user_id,floor,battle_id) VALUES($1,$2,$3) ON CONFLICT(user_id,floor) DO NOTHING',[user,Number(row.floor),id]);
 }
 const completed=await clears(c,user);
 return{battle:{id,revision:nextRevision,state:next},cleared:completed,unlocked:runeUnlockedFloors(new Set(completed))};
}
