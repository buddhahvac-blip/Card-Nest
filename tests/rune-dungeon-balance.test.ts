import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RUNE_DUNGEON_FLOORS,RUNE_DUNGEON_WORLDS} from '../lib/rune-dungeon';
import {dungeonEnemyHealth,dungeonDamage,dungeonGuardGain,dungeonHealAmount,dungeonFrameTiming} from '../lib/rune-dungeon-balance';

test('Dungeon encounter health and capped incoming damage rise steadily inside every world',()=>{
 for(const world of RUNE_DUNGEON_WORLDS){
  const floors=RUNE_DUNGEON_FLOORS.filter(f=>f.world===world.id);
  for(let i=1;i<floors.length;i++){
   assert.ok(dungeonEnemyHealth(100,floors[i])>dungeonEnemyHealth(100,floors[i-1]));
   assert.ok(dungeonDamage(999,'rival',floors[i],1,50,1)>dungeonDamage(999,'rival',floors[i-1],1,50,1));
  }
  assert.ok(dungeonEnemyHealth(999,floors[9])<=131);
 }
});
test('rival heal and Guard are bounded without changing player defense or healing',()=>{
 for(const floor of RUNE_DUNGEON_FLOORS){
  assert.ok(dungeonGuardGain(999,0,'rival',floor)<=15);
  assert.equal(dungeonGuardGain(999,15,'rival',floor),0);
  assert.ok(dungeonHealAmount(999,'rival',floor)<=11);
  assert.equal(dungeonGuardGain(32,0,'you',floor),32);
  assert.equal(dungeonHealAmount(32,'you',floor),32);
  assert.ok(dungeonDamage(6,'you',floor,1,20,1)>=17);
  assert.ok(dungeonDamage(6,'you',floor,17,20,1)>dungeonDamage(6,'you',floor,1,20,1));
 }
});
test('Quick animations reduce waiting without changing the original full animation option',()=>{
 for(const [kind,variant] of [['attack','strike'],['attack','special'],['swap',undefined]]){
  const fast=dungeonFrameTiming(kind!,variant,true),full=dungeonFrameTiming(kind!,variant,false);
  assert.ok(fast.duration<full.duration);
  assert.ok(fast.settle<fast.duration);
  assert.ok(full.settle<full.duration);
 }
});
test('Dungeon retry opens a fresh attempt, and next level depends on a confirmed same-world clear',()=>{
 const page=readFileSync('app/rune-dungeon-client.tsx','utf8');
 const battle=readFileSync('app/nest-battles.tsx','utf8');
 const server=readFileSync('app/api/dungeon/route.ts','utf8');
 assert.match(page,/action:'start',floor/);
 assert.match(page,/setBattleInstance\(value=>value\+1\)/);
 assert.match(page,/onRetry:\(\)=>\{void startFloor\(floor.floor\)\}/);
 assert.match(page,/onNext:cleared.has\(floor.floor\)&&worldFloorNumber\(floor.floor\)<10/);
 assert.match(page,/initialTeam:lastTeam,onTeamChange:setLastTeam/);
 assert.match(battle,/onClick=\{dungeon.onRetry\}>Retry level/);
 assert.match(battle,/onClick=\{dungeon.onNext\}>Next level/);
 assert.match(page,/15_200-\(Date.now\(\)-attemptOpenedAt.current\)/);
 assert.match(server,/started_at<=now\(\)-interval '15 seconds'/);
});
