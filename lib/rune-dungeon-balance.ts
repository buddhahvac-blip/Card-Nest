import {worldFloorNumber} from './rune-dungeon';

/** Dungeon-only encounter tuning; never changes collectible card stats or practice PvP. */
export type DungeonBalanceFloor={floor:number;hpMultiplier:number;damageMultiplier:number};
export function dungeonEnemyHealth(health:number, floor:DungeonBalanceFloor){
 return Math.max(1,Math.round(Math.min(78,Math.max(48,health))*floor.hpMultiplier));
}
export function dungeonDamage(raw:number, side:'you'|'rival',floor:DungeonBalanceFloor,round:number,attack:number,affinity:number){
 const level=worldFloorNumber(floor.floor);
 const world=Math.floor((floor.floor-1)/10);
 if(side==='rival'){
  const cap=8+level*1.3+world*1.5;
  return Math.max(1,Math.round(Math.min(cap,raw*floor.damageMultiplier)));
 }
 // Even low-attack support cards can make meaningful progress through a dungeon.
 // Momentum helps resolve prolonged fights without a forced win or turn timer.
 const momentum=1+Math.min(.6,Math.max(0,round-10)*.06);
 return Math.max(1,Math.round(Math.max(raw,(15+attack*.1)*affinity)*momentum));
}
export function dungeonGuardGain(amount:number,current:number,side:'you'|'rival',floor:DungeonBalanceFloor){
 if(side==='you')return amount;
 const cap=8+Math.floor(worldFloorNumber(floor.floor)*.7);
 return Math.max(0,Math.min(amount,cap-current));
}
export function dungeonHealAmount(amount:number,side:'you'|'rival',floor:DungeonBalanceFloor){
 return side==='rival'?Math.min(amount,5+Math.floor(worldFloorNumber(floor.floor)*.6)):amount;
}
export function dungeonFrameTiming(kind:string,variant:string|undefined,quick:boolean){
 if(quick)return kind==='swap'?{duration:220,settle:90}:variant==='special'?{duration:380,settle:175}:{duration:290,settle:125};
 return kind==='swap'?{duration:520,settle:210}:variant==='special'?{duration:820,settle:390}:{duration:680,settle:300};
}
