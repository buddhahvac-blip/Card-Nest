import {seasonCard} from './season-manifest';
import {RUNE_DUNGEON_FLOORS, worldFloorNumber} from './rune-dungeon';
import {abilityDamage, affinityMultiplier, guardDamage, strikeDamage} from './nest-battle-rules';
import {dungeonEnemyHealth,dungeonDamage,dungeonGuardGain,dungeonHealAmount} from './rune-dungeon-balance';
import {battleAbilityProfile,rarityAttackTuning} from './battle-ability-profile';

export type TeamSide='player'|'enemy';
export type TeamMove='strike'|'skill'|'special'|'guard';
export type TeamCommand={actor:string;move:TeamMove;target:string};
export type TeamFighter={key:string;id:string;hp:number;maxHp:number;guard:number;energy:number;cooldown:number;specialCooldown:number;speedDelta:number;exposed:boolean};
export type TeamEvent={actor:string;target:string;kind:'damage'|'guard'|'heal'|'haste'|'expose';amount:number;blocked?:number;label?:string;variant?:'strike'|'ability'|'special';targetHp?:number;targetGuard?:number;actorEnergy?:number;};
export type TeamState={events:TeamEvent[];floor:number;round:number;player:TeamFighter[];enemy:TeamFighter[];status:'playing'|'won'|'lost';log:string[]};
const card=(id:string)=>{const c=seasonCard(id);if(!c)throw Error('Unknown Guardian');return c;};
const floorFor=(n:number)=>{const f=RUNE_DUNGEON_FLOORS.find(f=>f.floor===n);if(!f)throw Error('Unknown level');return f;};
const living=(t:TeamFighter[])=>t.filter(x=>x.hp>0);
const sideOf=(key:string):TeamSide=>key.startsWith('player:')?'player':'enemy';
function team(ids:readonly string[],side:TeamSide,floor:number):TeamFighter[]{
 if(ids.length!==3||new Set(ids).size!==3)throw Error('Choose three distinct Guardians');
 return ids.map((id,i)=>{const c=card(id),hp=side==='player'?Math.max(1,c.health):dungeonEnemyHealth(c.health,floorFor(floor));return {key:side+':'+i,id,hp,maxHp:hp,guard:0,energy:2,cooldown:0,specialCooldown:0,speedDelta:0,exposed:false};});
}
export function teamBattleStart(floor:number,player:readonly string[],enemy:readonly string[]):TeamState{
 return {floor,round:1,player:team(player,'player',floor),enemy:team(enemy,'enemy',floor),status:'playing',events:[],log:['All three Guardians fight together. Choose a move for each, then resolve the round.']};
}
export function teamMoveInfo(f:TeamFighter,move:TeamMove){
 const c=card(f.id),profile=battleAbilityProfile(c.rarity),tuning=rarityAttackTuning(c.rarity);
 if(move==='strike')return {label:({Ember:'Flame Strike',Tide:'Tide Strike',Bloom:'Wild Strike',Volt:'Spark Strike',Mystic:'Rune Strike',Shadow:'Shadow Strike'} as Record<string,string>)[c.theme]||'Quick Strike',effect:'damage',amount:0,cost:0,cooldown:0,ready:true};
 if(move==='guard')return {label:'Rune Guard',effect:'guard',amount:Math.max(12,Math.round(tuning.guard+c.defense*.2)),cost:1,cooldown:0,ready:f.energy>=1};
 if(profile==='uncommon')return {label:'Unavailable',effect:'none',amount:0,cost:3,cooldown:0,ready:false};
 if(profile==='high'){
  const special=move==='special',cost=special?3:1;
  const names:Record<string,[string,string]>={Ember:['Ember Talon','Inferno Break'],Tide:['Torrent Lash','Tidal Surge'],Bloom:['Briar Assault','Verdant Wrath'],Volt:['Arc Bolt','Storm Break'],Mystic:['Astral Pulse','Starfall'],Shadow:['Night Slash','Eclipse Strike']};
  const pair=names[c.theme]||['Rune Assault','Signature Strike'];
  return {label:pair[special?1:0],effect:'damage',amount:special?tuning.special:tuning.power,cost,cooldown:special?4:2,ready:f.energy>=cost&&(special?f.specialCooldown:f.cooldown)===0};
 }
 const a=move==='special'?c.abilitySecondary:c.abilityPrimary,cost=Math.max(1,a.energyCost||1);
 const effects:Record<string,string>={deal_damage:'damage',gain_guard:'guard',heal:'heal',gain_speed:'haste',reduce_speed:'expose'};
 return {label:a.name,effect:effects[a.effect]||'damage',amount:a.amount||20,cost,cooldown:Math.max(move==='special'?4:1,a.cooldownTurns||2),ready:f.energy>=cost&&(move==='special'?f.specialCooldown:f.cooldown)===0};
}
export function teamTargets(state:TeamState,f:TeamFighter,move:TeamMove){
 const effect=teamMoveInfo(f,move).effect,side=sideOf(f.key),own=state[side],other=state[side==='player'?'enemy':'player'];
 return living(['guard','heal','haste'].includes(effect)?own:other);
}
/** Choose a useful legal target for the chosen skill, retaining an explicit valid target. */
export function teamSmartTarget(state:TeamState,f:TeamFighter,move:TeamMove,preferred?:string){
 const targets=teamTargets(state,f,move),effect=teamMoveInfo(f,move).effect,c=card(f.id);
 if(!targets.length)return undefined;
 if(preferred&&targets.some(t=>t.key===preferred))return preferred;
 if(effect==='heal'||effect==='guard')return [...targets].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.guard-b.guard||a.key.localeCompare(b.key))[0].key;
 if(effect==='haste')return [...targets].sort((a,b)=>card(b.id).attack-card(a.id).attack||card(a.id).speed-card(b.id).speed||a.key.localeCompare(b.key))[0].key;
 return [...targets].sort((a,b)=>Number(b.exposed)-Number(a.exposed)||affinityMultiplier(c.theme,card(b.id))-affinityMultiplier(c.theme,card(a.id))||a.hp-b.hp||a.key.localeCompare(b.key))[0].key;
}
export function nextUnplannedGuardian(state:TeamState,actor:string,planned:readonly string[]){
 const alive=living(state.player),index=alive.findIndex(f=>f.key===actor);
 for(let i=1;i<=alive.length;i++){const f=alive[(index+i)%alive.length];if(f&&!planned.includes(f.key))return f.key;}
 return undefined;
}
export function teamSuggest(state:TeamState,side:TeamSide):TeamCommand[]{
 const own=state[side],other=state[side==='player'?'enemy':'player'],foes=living(other),allies=living(own);
 return allies.map((f,index)=>{
  const c=card(f.id),special=teamMoveInfo(f,'special'),skill=teamMoveInfo(f,'skill'),injured=[...allies].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
  let move:TeamMove='strike';
  if(special.ready&&special.effect==='damage')move='special';
  else if(skill.ready&&skill.effect==='damage')move='skill';
  else if(skill.ready&&skill.effect==='heal'&&injured.hp/injured.maxHp<.55)move='skill';
  else if(special.ready&&special.effect==='heal'&&injured.hp/injured.maxHp<.45)move='special';
  else if(skill.ready&&skill.effect==='expose'&&state.round%3===1)move='skill';
  else if(f.energy>=1&&f.hp/f.maxHp<.34&&f.guard<8&&side==='enemy'&&state.round%2===0)move='guard';
  const effect=teamMoveInfo(f,move).effect;
  let target:TeamFighter;
  if(['guard','heal','haste'].includes(effect))target=injured;
  else if(side==='enemy')target=foes[index%foes.length];
  else target=[...foes].sort((a,b)=>Number(b.exposed)-Number(a.exposed)||affinityMultiplier(c.theme,card(b.id))-affinityMultiplier(c.theme,card(a.id))||a.hp-b.hp)[0];
  return {actor:f.key,move,target:target.key};
 });
}
function applyMove(state:TeamState,actor:TeamFighter,command:TeamCommand,notes:string[]){
 const side=sideOf(actor.key),own=state[side],other=state[side==='player'?'enemy':'player'],c=card(actor.id);
 let move=command.move,info=teamMoveInfo(actor,move);
 if(!info.ready){move='strike';info=teamMoveInfo(actor,move)}
 const allied=['guard','heal','haste'].includes(info.effect),targetList=living(allied?own:other);
 const target=targetList.find(t=>t.key===command.target)||targetList[0];
 if(!target)return;
 const f=floorFor(state.floor),combatSide=side==='player'?'you':'rival';
 if(move==='strike')actor.energy=Math.min(3,actor.energy+1);
 else{actor.energy-=info.cost;if(move==='skill')actor.cooldown=info.cooldown;if(move==='special')actor.specialCooldown=info.cooldown;}
 const name=(side==='enemy'?'Rival ':'')+c.name,targetName=card(target.id).name;
 const visual={actor:actor.key,target:target.key,label:info.label,actorEnergy:actor.energy,variant:move==='strike'?'strike' as const:move==='special'?'special' as const:'ability' as const};
 if(info.effect==='heal'){const before=target.hp;target.hp=Math.min(target.maxHp,target.hp+dungeonHealAmount(info.amount,combatSide,f));state.events.push({...visual,kind:'heal',amount:target.hp-before,targetHp:target.hp});notes.push(name+' healed '+targetName+' for '+(target.hp-before)+' HP.');return;}
 if(info.effect==='guard'){const amount=dungeonGuardGain(info.amount,target.guard,combatSide,f);target.guard+=amount;state.events.push({...visual,kind:'guard',amount,targetGuard:target.guard});notes.push(name+' shielded '+targetName+' for '+amount+'.');return;}
 if(info.effect==='haste'){target.speedDelta+=info.amount;state.events.push({...visual,kind:'haste',amount:info.amount});notes.push(name+' hastened '+targetName+' for next round.');return;}
 if(info.effect==='expose'){target.exposed=true;target.speedDelta-=info.amount;state.events.push({...visual,kind:'expose',amount:info.amount});notes.push(name+' exposed '+targetName+' — next attack gains 25%.');return;}
 const foe=card(target.id),raw=move==='strike'?strikeDamage(c,foe):abilityDamage(c,foe,info.amount),boost=target.exposed?1.25:1;
 const amount=Math.round(dungeonDamage(raw,combatSide,f,state.round,c.attack,affinityMultiplier(c.theme,foe))*boost);
 target.exposed=false;
 const result=guardDamage(amount,target.guard);target.guard=result.guard;target.hp=Math.max(0,target.hp-result.damage);
 state.events.push({...visual,kind:'damage',amount:result.damage,blocked:result.absorbed,targetHp:target.hp,targetGuard:target.guard});
 notes.push(name+' used '+info.label+' on '+targetName+' · '+result.damage+' damage'+(target.hp===0?' · defeated!':'')+'.');
}
export function teamResolve(state:TeamState,commands:readonly TeamCommand[]):TeamState{
 if(state.status!=='playing')return state;
 const player=state.player.map(f=>({...f})),enemy=state.enemy.map(f=>({...f})),next={...state,player,enemy,log:[] as string[],events:[] as TeamEvent[]},notes:string[]=[];
 const seen=new Set<string>();
 for(const c of commands){
  const actor=player.find(f=>f.key===c.actor&&f.hp>0);
  if(!actor||seen.has(c.actor)||!teamMoveInfo(actor,c.move).ready||!teamTargets(next,actor,c.move).some(t=>t.key===c.target))throw Error('Choose one legal move and target for every living Guardian');
  seen.add(c.actor);
 }
 if(seen.size!==living(player).length)throw Error('Choose a move for every living Guardian');
 const all=[...commands,...teamSuggest(next,'enemy')];
 const order=all.map(c=>({command:c,actor:[...player,...enemy].find(f=>f.key===c.actor)!})).sort((a,b)=>card(b.actor.id).speed+b.actor.speedDelta-card(a.actor.id).speed-a.actor.speedDelta||Number(sideOf(b.actor.key)==='player')-Number(sideOf(a.actor.key)==='player')||a.actor.key.localeCompare(b.actor.key));
 // Speed effects from earlier rounds determine this round; new effects apply next round.
 for(const f of [...player,...enemy])f.speedDelta=0;
 for(const {actor,command} of order){if(actor.hp<=0||!living(player).length||!living(enemy).length)continue;applyMove(next,actor,command,notes);}
 // Guard is a one-round defense in the team mode; do not allow permanent stacking.
 for(const f of [...player,...enemy]){f.guard=0;f.cooldown=Math.max(0,f.cooldown-1);f.specialCooldown=Math.max(0,f.specialCooldown-1);}
 next.status=!living(enemy).length?'won':!living(player).length?'lost':'playing';
 next.round=state.round+1;next.log=notes.length?notes:['No actions resolved.'];
 return next;
}
