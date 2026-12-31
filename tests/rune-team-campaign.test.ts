import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {startTeamCampaign,advanceTeamCampaign,readTeamCampaign,CampaignError} from '../lib/rune-team-campaign';
import {teamSuggest} from '../lib/rune-team-battle';

const team=['reserved-047','reserved-049','reserved-050'];
test('isolated team campaign persists only server-resolved wins and enforces ownership, sequence and round versions',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE SCHEMA cardnest_v1; CREATE TABLE cardnest_v1.users(id text PRIMARY KEY); SET search_path TO cardnest_v1, public; INSERT INTO users(id) VALUES('test-a'),('test-b');");
  await db.exec(readFileSync('drizzle/0019_rune_team_campaign.sql','utf8'));
  const sql={query:(q:string,params?:any[])=>db.query(q,params)};
  assert.deepEqual((await readTeamCampaign(sql,'test-a')).unlocked,[1,11,21]);
  await assert.rejects(()=>startTeamCampaign(sql,'test-a',2,team,'test'),(e:any)=>e instanceof CampaignError&&e.status===409);
  await assert.rejects(()=>startTeamCampaign(sql,'test-a',1,[team[0],team[0],team[2]],'test'),/distinct/);
  let battle=await startTeamCampaign(sql,'test-a',1,team,'test');
  assert.equal((await readTeamCampaign(sql,'test-a')).battle?.id,battle.id);
  await assert.rejects(()=>advanceTeamCampaign(sql,'test-b',battle.id,0,teamSuggest(battle.state,'player')),(e:any)=>e instanceof CampaignError&&e.status===404);
  await assert.rejects(()=>advanceTeamCampaign(sql,'test-a',battle.id,0,[{actor:'player:0',move:'strike',target:'player:1'}]),/valid skill/);
  const first=await advanceTeamCampaign(sql,'test-a',battle.id,battle.revision,teamSuggest(battle.state,'player'));
  await assert.rejects(()=>advanceTeamCampaign(sql,'test-a',battle.id,0,teamSuggest(battle.state,'player')),(e:any)=>e instanceof CampaignError&&e.status===409);
  battle=first.battle;
  while(battle.state.status==='playing'&&battle.revision<25)battle=(await advanceTeamCampaign(sql,'test-a',battle.id,battle.revision,teamSuggest(battle.state,'player'))).battle;
  assert.equal(battle.state.status,'won');
  const progress=await readTeamCampaign(sql,'test-a');
  assert.deepEqual(progress.cleared,[1]);assert.deepEqual(progress.unlocked,[1,2,11,21]);assert.equal(progress.battle,null);
  assert.equal((await readTeamCampaign(sql,'test-b')).cleared.length,0);
  await assert.rejects(()=>advanceTeamCampaign(sql,'test-a',battle.id,battle.revision,[]),(e:any)=>e instanceof CampaignError&&e.status===409);
  const next=await startTeamCampaign(sql,'test-a',2,team,'test');
  assert.equal(next.state.floor,2);
  const replacement=await startTeamCampaign(sql,'test-a',2,team,'test');
  await assert.rejects(()=>advanceTeamCampaign(sql,'test-a',next.id,0,teamSuggest(next.state,'player')),(e:any)=>e instanceof CampaignError&&e.status===409);
  assert.equal((await readTeamCampaign(sql,'test-a')).battle?.id,replacement.id);
  assert.equal((await readTeamCampaign(sql,'test-a')).cleared.length,1);
 }finally{await db.close()}
});
test('team campaign endpoint is fail-closed and does not grant existing rewards',()=>{
 const route=readFileSync('app/api/dungeon/team/route.ts','utf8');
 const store=readFileSync('lib/rune-team-campaign.ts','utf8');
 assert.match(route,/RUNE_TEAM_CAMPAIGN_ENABLED==='true'/);
 assert.match(route,/currentUser\(\)/);
 assert.match(route,/strictBody\(req,command\)/);
 assert.match(store,/FOR UPDATE/);
 // It never touches legacy rewards or existing collection tables.
 assert.doesNotMatch(store.replace(/^\s*\/\/.*$/gm,''),/\b(?:rune_dungeon_progress|rune_dungeon_clears|rune_energy|entitlements|grantDungeonReward)\b/);
});
