import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {teamBattleStart,teamResolve,teamSuggest,teamTargets,teamMoveInfo,teamSmartTarget,nextUnplannedGuardian,type TeamCommand} from '../lib/rune-team-battle';
import {dungeonEnemyRotations,RUNE_DUNGEON_FLOORS} from '../lib/rune-dungeon';
import {seasonCard,seasonManifest} from '../lib/season-manifest';
import art from '../data/common-master-art.json';

const starter=['tidefin-003','reserved-047','shadowclaw-007'];
const stronger=['reserved-047','reserved-049','reserved-050'];
const enemies=['reserved-015','reserved-020','reserved-025'];
test('all six Guardians share the field, all living players act, and original state remains unchanged',()=>{
 const start=teamBattleStart(1,starter,enemies),before=structuredClone(start);
 assert.equal(start.player.length,3);assert.equal(start.enemy.length,3);
 const moves=start.player.map((f,i):TeamCommand=>({actor:f.key,move:'strike',target:start.enemy[i].key}));
 const next=teamResolve(start,moves);
 assert.deepEqual(start,before);
 for(const id of starter)assert.ok(next.log.some(line=>line.startsWith(seasonCard(id)!.name+' used')));
 assert.equal(next.round,2);
 assert.ok(next.events.length>=3);
 assert.ok(next.events.every(event=>event.actor&&event.target&&event.amount>=0));
 assert.ok(next.enemy.some(x=>x.hp<x.maxHp));
 assert.throws(()=>teamResolve(start,[moves[0],moves[0],moves[2]]),/one legal move/);
 assert.throws(()=>teamResolve(start,moves.slice(0,2)),/every living Guardian/);
});
test('skills target allies or opponents as appropriate and team Guard protects a teammate',()=>{
 const start=teamBattleStart(4,starter,enemies);
 const healer=start.player[2];
 assert.equal(teamMoveInfo(healer,'skill').effect,'heal');
 assert.equal(teamTargets(start,healer,'skill').length,3);
 assert.ok(teamTargets(start,healer,'skill').every(t=>t.key.startsWith('player:')));
 start.player[0].hp=10;
 const moves:TeamCommand[]=[{actor:start.player[0].key,move:'strike',target:start.enemy[0].key},{actor:start.player[1].key,move:'guard',target:start.player[0].key},{actor:healer.key,move:'skill',target:start.player[0].key}];
 const next=teamResolve(start,moves);
 assert.ok(next.log.some(line=>line.includes('healed Emberkit')));
 assert.ok(next.log.some(line=>line.includes('shielded Emberkit')));
 assert.ok(next.events.some(event=>event.kind==='heal'&&event.target==='player:0'));
 assert.ok(next.events.some(event=>event.kind==='guard'&&event.target==='player:0'));
 assert.throws(()=>teamResolve(start,[...moves.slice(0,2),{...moves[2],target:start.enemy[0].key}]),/legal move/);
});
test('the team preview supports fair progression across all thirty levels and several enemy rotations',()=>{
 const roster=seasonManifest.filter(c=>Object.hasOwn(art,c.id));
 let normalBossLosses=0;
 for(let seed=0;seed<7;seed++){
  const rotations=dungeonEnemyRotations(roster,'team-test-'+seed);
  for(const floor of RUNE_DUNGEON_FLOORS){
   for(const ids of [starter,stronger]){
    let state=teamBattleStart(floor.floor,ids,rotations[String(floor.floor)]);
    while(state.status==='playing'&&state.round<=22)state=teamResolve(state,teamSuggest(state,'player'));
    assert.notEqual(state.status,'playing','should not stall: '+floor.floor);
    if(ids===stronger)assert.equal(state.status,'won','free roster can beat level '+floor.floor);
    if(ids===starter&&floor.floor%10===1){assert.equal(state.status,'won');assert.ok(state.round<=5);}
    if(ids===starter&&floor.floor%10===0&&state.status==='lost')normalBossLosses++;
    assert.equal(teamResolve(state,[]),state,'finished battle cannot award duplicate results');
   }
  }
 }
 assert.ok(normalBossLosses>0,'bosses challenge weaker team');
});

test('the preview uses the official crest and original, optional combat effects',()=>{
 const setup=readFileSync('app/nest-battles.tsx','utf8');
 const lab=readFileSync('app/rune-dungeon/team-battle-preview/team-preview.tsx','utf8');
 assert.match(setup,/src="\/brand\/nestrune-crest.webp" alt="Official NestRune gold company crest"/);
 assert.match(lab,/prefers-reduced-motion: reduce/);
 assert.match(lab,/for\(const event of next.events\)/);
 assert.match(lab,/<ThemeAttack from=\{points.from\} to=\{points.to\}/);
 assert.match(lab,/<ArenaEnvironment world=\{floorData.world\}/);
 assert.match(lab,/data-guardian-anchor/);
 assert.match(lab,/Unleash team attacks/);
 assert.match(lab,/setDisplay\(current=>/);
 assert.match(lab,/PRACTICE ONLY/);
 assert.match(lab,/if\(!campaign\)return/);
 assert.match(lab,/if\(campaign&&campaignMode==='account'\)/);
 assert.doesNotMatch(lab,/rune_dungeon_claims|grantDungeonReward/);
});
test('team battle adapts to phone-sized containers with large controls and a collapsible setup',()=>{
 const component=readFileSync('app/rune-dungeon/team-battle-preview/team-preview.tsx','utf8');
 const css=readFileSync('app/rune-dungeon/team-battle-preview/team-preview.module.css','utf8');
 assert.match(component,/Phone-width preview/);
 assert.match(component,/<details className=\{styles.setup\}/);
 assert.match(css,/container-type:inline-size/);
 assert.match(css,/max-width:390px/);
 assert.match(css,/@container \(max-width:560px\)/);
 assert.match(css,/\.buttons\{position:sticky;bottom:0/);
 assert.match(css,/min-height:44px/);
});
test('smart aim selects injured allies, useful rivals, and preserves valid manual choices',()=>{
 const state=teamBattleStart(1,starter,enemies);
 state.player[0].hp=4;
 assert.equal(teamSmartTarget(state,state.player[2],'skill'),state.player[0].key);
 assert.equal(teamSmartTarget(state,state.player[0],'strike',state.enemy[2].key),state.enemy[2].key);
 assert.ok(state.enemy.some(f=>f.key===teamSmartTarget(state,state.player[0],'strike',state.player[1].key)));
 state.enemy[0].hp=0;
 assert.notEqual(teamSmartTarget(state,state.player[0],'strike',state.enemy[0].key),state.enemy[0].key);
 assert.equal(nextUnplannedGuardian(state,'player:0',['player:0']),'player:1');
 assert.equal(nextUnplannedGuardian(state,'player:1',['player:0','player:1']),'player:2');
 assert.equal(nextUnplannedGuardian(state,'player:2',['player:0','player:1','player:2']),undefined);
});
