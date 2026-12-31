'use client';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type RefObject} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {ArrowRight,HeartPulse,Shield,Sparkles,Swords,Zap,Target} from 'lucide-react';
import {seasonCard,themeColors} from '@/lib/season-manifest';
import commonArt from '@/data/common-master-art.json';
import {RUNE_DUNGEON_FLOORS,dungeonEnemyRotations,worldFloorNumber,runeWorld,isRuneFloorUnlocked} from '@/lib/rune-dungeon';
import {teamBattleStart,teamResolve,teamSuggest,teamTargets,teamMoveInfo,teamSmartTarget,nextUnplannedGuardian,type TeamState,type TeamFighter,type TeamCommand,type TeamMove,type TeamEvent} from '@/lib/rune-team-battle';
import {ArenaEnvironment,AmbientParticles,BossEntrance,GreatNest,FloatingCombatText,battleStyles,type BattleEffect} from '../../battle-fx';
import {ThemeAttack,ThemeSupport,themeInk,fxTheme} from '../../theme-combat-fx';
import styles from './team-preview.module.css';

const art=commonArt as Record<string,string>;
const roster=Object.keys(art).map(id=>seasonCard(id)!).filter(Boolean);
const rotations=dungeonEnemyRotations(roster,'team-preview-v1');
const START=['tidefin-003','reserved-047','shadowclaw-007'];
const MOVES:TeamMove[]=['strike','skill','special','guard'];
type CampaignBattle={id:string;revision:number;state:TeamState};
const CAMPAIGN_KEY='nestrune-team-campaign-clears-v1';
const TEAM_KEY='nestrune-team-campaign-loadout-v1';
function safeClears(input:unknown){const result=new Set<number>();if(!Array.isArray(input))return [];for(const f of input.filter(x=>Number.isInteger(x)&&x>=1&&x<=30).sort((a,b)=>a-b))if(isRuneFloorUnlocked(f,result))result.add(f);return [...result];}
async function campaignRequest<T>(body?:unknown):Promise<T>{const response=await fetch('/api/dungeon/team',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});const data=await response.json();if(!response.ok)throw Error(data.error||'Account campaign unavailable.');return data as T;}
function newBattle(floor:number,team:string[]){return teamBattleStart(floor,team,rotations[String(floor)]);}
function asEffect(event:TeamEvent,state:TeamState):BattleEffect{
 const actor=[...state.player,...state.enemy].find(f=>f.key===event.actor)!;
 return {kind:event.kind==='damage'?'attack':event.kind==='guard'?'shield':event.kind==='haste'?'speed':event.kind==='expose'?'debuff':'heal',side:event.actor.startsWith('player')?'you':'rival',theme:seasonCard(actor.id)!.theme,amount:event.amount,blocked:event.blocked,variant:event.variant,label:event.label};
}
function TeamEffects({event,state,stageRef}:{event:TeamEvent|null;state:TeamState;stageRef:RefObject<HTMLDivElement|null>}){
 const [points,setPoints]=useState<{from:{x:number;y:number};to:{x:number;y:number}}|null>(null);
 useLayoutEffect(()=>{
  if(!event||!stageRef.current){setPoints(null);return}
  const stage=stageRef.current,measure=()=>{const b=stage.getBoundingClientRect();
   const point=(key:string)=>{const a=stage.querySelector(`[data-guardian-anchor="${key}"]`)?.getBoundingClientRect();return a?{x:a.left-b.left+a.width/2,y:a.top-b.top+a.height*.45}:{x:b.width/2,y:b.height/2}};
   setPoints({from:point(event.actor),to:point(event.target)})};
  measure();const ro=new ResizeObserver(measure);ro.observe(stage);return()=>ro.disconnect();
 },[event,stageRef]);
 if(!event||!points)return null;
 const effect=asEffect(event,state);
 return <div className={battleStyles.fxLayer} aria-hidden="true" data-kind={effect.kind} data-theme={effect.theme} data-variant={effect.variant||'ability'} style={{'--fx-color':themeInk[fxTheme(effect.theme)]} as CSSProperties}>
  <div className={battleStyles.cinematicVignette}/><div className={battleStyles.abilityBanner}><span>{effect.variant==='special'?'SIGNATURE ABILITY':event.kind==='damage'?'ATTACK':event.kind==='guard'?'GUARDIAN DEFENSE':'RUNE EFFECT'}</span><strong>{event.label}</strong></div>
  {effect.kind==='attack'&&<ThemeAttack from={points.from} to={points.to} theme={effect.theme} variant={effect.variant}/>}
  <div className={battleStyles.target} style={{left:points.to.x,top:points.to.y}}>{event.kind!=='damage'&&<ThemeSupport theme={effect.theme} kind={effect.kind as 'heal'|'shield'|'speed'|'debuff'}/>}<FloatingCombatText effect={effect}/></div>
 </div>
}
function Combatant({fighter,fx,selected,legalTarget,targeted,onClick,disabled}:{fighter:TeamFighter;fx:TeamEvent|null;selected:boolean;legalTarget:boolean;targeted:boolean;onClick:()=>void;disabled:boolean}){
 const c=seasonCard(fighter.id)!,side=fighter.key.startsWith('player')?'you':'rival';
 const motion=fx?.actor===fighter.key?(fx.kind==='damage'?(fx.variant==='special'?'special':fx.variant==='strike'?'attack':'cast'):fx.kind==='guard'?'guard':fx.kind==='heal'?'heal':'cast'):fx?.target===fighter.key&&fx.kind==='damage'?'hit':undefined;
 return <button type="button" className={styles.combatant} disabled={disabled||fighter.hp===0} data-down={fighter.hp===0} data-selected={selected} data-targeted={targeted} data-legal-target={legalTarget} aria-label={(side==='you'?'Your ':'Rival ')+c.name+(selected?', selected':'')+(targeted?', target':'')+', '+fighter.hp+' of '+fighter.maxHp+' HP'} onClick={onClick} style={{'--aura':themeColors[c.theme]} as CSSProperties}>
  <div className={`${styles.actor} ${battleStyles.fighter}`} data-theme={c.theme} data-battle-side={side} data-motion={motion} data-guard={fighter.guard>0}>
   <span className={styles.aura} aria-hidden="true"/><div data-guardian-anchor={fighter.key} className={styles.portrait}><Image unoptimized src={art[c.id]||c.avatarUrl||'/art/nestrune-card-back.svg'} alt={c.name+' battle avatar'} fill sizes="(max-width: 560px) 30vw, 200px" priority style={{objectFit:'cover'}}/></div>
   {targeted&&<span className={styles.targetRing}><Target size={22}/></span>}
  </div>
  <div className={styles.status}><strong>{c.name}</strong><small style={{color:themeColors[c.theme]}}>{c.theme} · {c.battleClass}</small><div className={styles.hp}><i style={{width:100*fighter.hp/fighter.maxHp+'%'}}/></div><span>{fighter.hp}/{fighter.maxHp} HP · {fighter.energy} Runes</span>{fighter.exposed&&<b>Exposed</b>}{fighter.hp===0&&<b>Resting</b>}</div>
 </button>
}
const effectHelp:Record<string,string>={damage:'Damage a rival',guard:'Shield an ally this round',heal:'Restore an ally’s HP',haste:'Speed up an ally next round',expose:'Slow a rival; next hit +25%'};
export default function TeamBattlePreview({campaign=false}:{campaign?:boolean}={}){
 const [floor,setFloor]=useState(1),[team,setTeam]=useState<string[]>(START),[state,setState]=useState<TeamState>(()=>newBattle(1,START)),[commands,setCommands]=useState<TeamCommand[]>(()=>teamSuggest(newBattle(1,START),'player')),[error,setError]=useState('');
 const [display,setDisplay]=useState<TeamState|null>(null);
 const [fx,setFx]=useState<TeamEvent|null>(null),[busy,setBusy]=useState(false),[cinematic,setCinematic]=useState(true),[chosen,setChosen]=useState('player:0'),[targeting,setTargeting]=useState(false);
 const [mobilePreview,setMobilePreview]=useState(false),[setupOpen,setSetupOpen]=useState(false);
 const [planned,setPlanned]=useState<string[]>([]),[manualTargets,setManualTargets]=useState<Record<string,string>>({});
 const [cleared,setCleared]=useState<number[]>([]),[campaignMode,setCampaignMode]=useState<'loading'|'guest'|'account'|'unavailable'>(campaign?'loading':'guest'),[serverBattle,setServerBattle]=useState<CampaignBattle|null>(null);
 const [campaignReady,setCampaignReady]=useState(!campaign);
 const stageRef=useRef<HTMLDivElement>(null),arenaRef=useRef<HTMLElement>(null);
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]),pending=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>{timers.current.forEach(clearTimeout)},[]);
 useEffect(()=>{
  if(!campaign)return;
  let active=true;
  let guestClears:number[]=[],guestTeam=START;try{guestClears=safeClears(JSON.parse(localStorage.getItem(CAMPAIGN_KEY)||'[]'));const saved=JSON.parse(localStorage.getItem(TEAM_KEY)||'null');if(Array.isArray(saved)&&saved.length===3&&new Set(saved).size===3&&saved.every(id=>Object.hasOwn(art,id)))guestTeam=saved;}catch{}
  const guest=()=>{if(!active)return;setCampaignMode('guest');setCleared(guestClears);setTeam(guestTeam);setCampaignReady(true);const next=RUNE_DUNGEON_FLOORS.find(f=>!guestClears.includes(f.floor)&&isRuneFloorUnlocked(f.floor,new Set(guestClears)));if(next){const b=newBattle(next.floor,guestTeam);setFloor(next.floor);setState(b);setCommands(teamSuggest(b,'player'));}};
  campaignRequest<{enabled:boolean;signedIn:boolean;cleared?:number[];battle?:CampaignBattle|null}>().then(data=>{
   if(!active)return;
   if(!data.enabled||!data.signedIn){guest();return}
   setCampaignMode('account');setCleared(data.cleared||[]);
   if(data.battle){const b=data.battle;setServerBattle(b);setTeam(b.state.player.map(f=>f.id));setFloor(b.state.floor);setState(b.state);setCommands(teamSuggest(b.state,'player'));setChosen(b.state.player.find(f=>f.hp>0)?.key||'player:0');setCampaignReady(true)}
   else {setCampaignReady(false);setSetupOpen(true);const next=RUNE_DUNGEON_FLOORS.find(f=>!(data.cleared||[]).includes(f.floor)&&isRuneFloorUnlocked(f.floor,new Set(data.cleared||[])));if(next)setFloor(next.floor)}
  }).catch(()=>{if(active){setCampaignMode('unavailable');setCampaignReady(false);setError('Account campaign service is unavailable. Try reloading; no progress was changed.')}});
  return()=>{active=false};
 },[campaign]);
 function saveGuestWin(level:number){setCleared(current=>{const next=safeClears([...current,level]);try{localStorage.setItem(CAMPAIGN_KEY,JSON.stringify(next))}catch{}return next;});}

 const floorData=RUNE_DUNGEON_FLOORS.find(f=>f.floor===state.floor)!;
 const visible=display||state;
 const world=runeWorld(floorData.world),intents=state.status==='playing'?teamSuggest(state,'enemy'):[];
 const active=state.player.find(f=>f.key===chosen&&f.hp>0)||state.player.find(f=>f.hp>0),activeCommand=commands.find(c=>c.actor===active?.key);
 const legal=active&&activeCommand?teamTargets(state,active,activeCommand.move):[];
 async function launch(n=floor){
  if(busy||campaign&&campaignMode==='loading')return;
  if(campaign&&!isRuneFloorUnlocked(n,new Set(cleared))){setError('Clear the earlier levels in this world first.');return;}
  if(campaign&&campaignMode==='unavailable'){setError('Account campaign service is unavailable. Reload before trying again.');return;}
  setBusy(true);
  try{
   let next:TeamState;
   if(campaign&&campaignMode==='account'){const data=await campaignRequest<{battle:CampaignBattle}>({action:'start',floor:n,team});setServerBattle(data.battle);next=data.battle.state;}
   else {next=newBattle(n,team);if(campaign)try{localStorage.setItem(TEAM_KEY,JSON.stringify(team))}catch{}}
   setCampaignReady(true);setState(next);setCommands(teamSuggest(next,'player'));setError('');setFloor(n);setChosen('player:0');setTargeting(false);setPlanned([]);setManualTargets({});setSetupOpen(false);requestAnimationFrame(()=>arenaRef.current?.scrollIntoView({behavior:'instant',block:'start'}))
  }catch(e){setError(e instanceof Error?e.message:'Choose three Guardians.')}
  finally{setBusy(false)}
 }
 function advance(actor:string){
  const nextPlanned=[...new Set([...planned,actor])];setPlanned(nextPlanned);setTargeting(false);
  const next=nextUnplannedGuardian(state,actor,nextPlanned);if(next)setChosen(next);
 }
 function chooseMove(move:TeamMove){
  if(busy||!active||!teamMoveInfo(active,move).ready)return;
  const target=teamSmartTarget(state,active,move,manualTargets[active.key]);
  if(!target)return;
  setCommands(old=>old.map(c=>c.actor===active.key?{actor:active.key,move,target}:c));advance(active.key);
 }
 function tap(f:TeamFighter){
  if(busy||state.status!=='playing'||f.hp===0)return;
  if(active&&activeCommand&&legal.some(t=>t.key===f.key)&&(targeting||f.key.startsWith('enemy'))){
   setCommands(old=>old.map(c=>c.actor===active.key?{...c,target:f.key}:c));
   setManualTargets(old=>({...old,[active.key]:f.key}));
   if(targeting)advance(active.key);else setTargeting(false);return;
  }
  if(f.key.startsWith('player')){setChosen(f.key);setTargeting(false);}
 }
 async function resolve(){
  if(busy||!campaignReady)return;
  setBusy(true);
  try{
   let next:TeamState;let serverClears:number[]|undefined;
   if(campaign&&campaignMode==='account'){
    if(!serverBattle)throw Error('Start your saved campaign first.');
    const result=await campaignRequest<{battle:CampaignBattle;cleared:number[]}>({action:'round',battleId:serverBattle.id,revision:serverBattle.revision,commands});
    setServerBattle(result.battle);next=result.battle.state;serverClears=result.cleared;
   }else next=teamResolve(state,commands);
   setError('');setTargeting(false);
   const finish=()=>{timers.current.forEach(clearTimeout);timers.current=[];pending.current=null;setState(next);if(campaign&&serverClears)setCleared(serverClears);else if(campaign&&campaignMode==='guest'&&next.status==='won')saveGuestWin(next.floor);setCommands(next.status==='playing'?teamSuggest(next,'player'):[]);setFx(null);setDisplay(null);setBusy(false);setPlanned([]);setManualTargets({});setChosen(next.player.find(f=>f.hp>0)?.key||'player:0')};
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!cinematic||!next.events.length){finish();return;}
   pending.current=finish;setDisplay(state);setBusy(true);
   requestAnimationFrame(()=>arenaRef.current?.scrollIntoView({behavior:'instant',block:'start'}));
   let delay=0;
   for(const event of next.events){
    timers.current.push(setTimeout(()=>setFx(event),delay));
    timers.current.push(setTimeout(()=>setDisplay(current=>{
     if(!current)return current;
     const update=(f:TeamFighter)=>({...f,...(f.key===event.actor&&event.actorEnergy!==undefined?{energy:event.actorEnergy}:{}),...(f.key===event.target?{...(event.targetHp!==undefined?{hp:event.targetHp}:{}),...(event.targetGuard!==undefined?{guard:event.targetGuard}:{})}:{})});
     return {...current,player:current.player.map(update),enemy:current.enemy.map(update)};
    }),delay+(event.variant==='special'?410:330)));
    delay+=event.variant==='special'?850:680;
   }
   timers.current.push(setTimeout(finish,delay));
  }catch(e){setBusy(false);setError(e instanceof Error?e.message:'Check your moves.');}
 }
 return <div className={styles.previewShell} data-phone-preview={mobilePreview}><main className={styles.lab}>
 <header className={styles.header}><Link href="/"><Image src="/brand/nestrune-crest.webp" alt="Official NestRune gold crest" width={42} height={42}/> NestRune</Link><span>{campaign?'RUNE DUNGEON · TEAM CAMPAIGN':'RUNE DUNGEON · TEAM COMBAT PLAYTEST'}</span><Link href="/rune-dungeon">Dungeon map</Link><button type="button" className={styles.phoneToggle} aria-pressed={mobilePreview} onClick={()=>setMobilePreview(v=>!v)}>{mobilePreview?'Full-width preview':'Phone-width preview'}</button></header>
 {campaign&&<section className={styles.campaignProgress} aria-label="Campaign progress"><div><strong>{cleared.length} / 30 levels cleared</strong><small>{campaignMode==='account'?'Account progress is saved after server-verified wins.':campaignMode==='guest'?'Practice progression is saved on this browser only. No rewards.':campaignMode==='loading'?'Checking saved progress…':'Saved campaign unavailable.'}</small></div><Link href="/rune-dungeon/team-battle-preview">Free play lab</Link></section>}<details className={styles.setup} open={setupOpen} onToggle={e=>setSetupOpen(e.currentTarget.open)}><summary>Choose your team and level</summary><p>Pick three Guardians. Try a Striker, Disruptor and Support for a balanced team.</p><div className={styles.setupGrid}><label>Dungeon level<select disabled={busy} value={floor} onChange={e=>setFloor(Number(e.target.value))}>{RUNE_DUNGEON_FLOORS.map(f=><option key={f.floor} value={f.floor} disabled={campaign&&!isRuneFloorUnlocked(f.floor,new Set(cleared))}>{campaign&&!isRuneFloorUnlocked(f.floor,new Set(cleared))?'🔒 ':campaign&&cleared.includes(f.floor)?'✓ ':''}{runeWorld(f.world).name} · Level {worldFloorNumber(f.floor)}{f.boss||f.worldBoss?' · Boss':''}</option>)}</select></label>{team.map((id,i)=><label key={i}>Guardian {i+1}<select disabled={busy} value={id} onChange={e=>setTeam(t=>t.map((x,j)=>j===i?e.target.value:x))}>{roster.map(c=><option key={c.id} value={c.id} disabled={team.includes(c.id)&&c.id!==id}>{c.name} · {c.battleClass}</option>)}</select></label>)}</div><button type="button" disabled={busy||campaign&&campaignMode==='loading'} onClick={()=>{void launch()}}>Enter encounter <ArrowRight size={17}/></button></details>
 <section ref={arenaRef} className={styles.arena}>
 <div className={styles.arenaTitle}><div><small>{world.name.toUpperCase()} · LEVEL {worldFloorNumber(state.floor)}</small><h1>{floorData.name}</h1></div><div><strong>{busy?'Guardians in motion…':state.status==='playing'?'Round '+state.round:state.status==='won'?'Victory!':'Try again'}</strong><small>{campaign?'3 VS 3 · FREE CAMPAIGN':'3 VS 3 · PRACTICE ONLY'}</small></div></div>
 <div ref={stageRef} className={`${styles.battlefield} ${battleStyles.arena}`} data-fx={fx?asEffect(fx,state).kind:'idle'} data-variant={fx?.variant}>
 <ArenaEnvironment world={floorData.world}/><AmbientParticles world={floorData.world}/>
 {(floorData.boss||floorData.worldBoss)&&state.round===1&&<BossEntrance name={floorData.name} theme={seasonCard(state.enemy[0].id)!.theme}/>}
 <div className={styles.formation} data-side="player"><h2>YOUR GUARDIANS</h2>{visible.player.map(f=><Combatant key={f.key} fighter={f} fx={fx} selected={active?.key===f.key} legalTarget={targeting&&legal.some(t=>t.key===f.key)} targeted={activeCommand?.target===f.key} disabled={busy||state.status!=='playing'} onClick={()=>tap(f)}/>)}</div>
 <div className={styles.center}><GreatNest/><strong>VS</strong><small>{world.name}</small></div>
 <div className={styles.formation} data-side="enemy"><h2>RIVAL GUARDIANS</h2>{visible.enemy.map(f=><Combatant key={f.key} fighter={f} fx={fx} selected={false} legalTarget={targeting&&legal.some(t=>t.key===f.key)} targeted={activeCommand?.target===f.key} disabled={busy||state.status!=='playing'} onClick={()=>tap(f)}/>)}</div>
 <TeamEffects key={fx?fx.actor+':'+fx.target+':'+fx.kind:'idle'} event={fx} state={state} stageRef={stageRef}/>
 </div>
 {campaign&&!campaignReady?<div className={styles.result}><p>{campaignMode==='loading'?'Loading progress…':campaignMode==='unavailable'?'Saved campaign unavailable. Please reload.':'Choose your team above and enter an unlocked encounter.'}</p></div>:state.status==='playing'&&active&&activeCommand?<div className={styles.dock}>
 <div className={styles.dockHeader}><div><span>COMMAND · {seasonCard(active.id)!.battleClass.toUpperCase()}</span><strong>{seasonCard(active.id)!.name}</strong><small>{targeting?'Tap the glowing Guardian you want to target.':planned.length===commands.length?'Team ready! Unleash attacks or edit any Guardian.':'Choose a skill. Smart aim picks a target and moves to the next Guardian.'}</small></div><button type="button" className={styles.planned} disabled={busy} aria-pressed={targeting} onClick={()=>setTargeting(v=>!v)}><strong>{targeting?'Tap to aim':'Smart target · change'}</strong><small>{seasonCard([...state.player,...state.enemy].find(f=>f.key===activeCommand.target)!.id)!.name} <Target size={13}/></small></button></div>
 <div className={styles.skillDeck}>{MOVES.map(move=>{const m=teamMoveInfo(active,move);if(m.effect==='none')return null;const Icon=move==='strike'?Swords:move==='special'?Sparkles:m.effect==='guard'?Shield:m.effect==='heal'?HeartPulse:Zap;return <button type="button" key={move} className={styles.skill} data-special={move==='special'} aria-pressed={activeCommand.move===move} disabled={busy||!m.ready} onClick={()=>chooseMove(move)}><Icon size={25}/><span><strong>{m.label}</strong><small>{m.ready?(m.cost?m.cost+(m.cost===1?' Rune · ':' Runes · '):'')+(effectHelp[m.effect]||''): 'Recharging · '+m.cost+' Runes'}</small></span></button>})}</div>
 <div className={styles.teamPlan}>{commands.map(cmd=>{const f=state.player.find(f=>f.key===cmd.actor)!;return <button type="button" disabled={busy} key={f.key} aria-pressed={active?.key===f.key} onClick={()=>{setChosen(f.key);setTargeting(false)}}><strong>{planned.includes(f.key)?'✓ ':''}{seasonCard(f.id)!.name}</strong><small>{teamMoveInfo(f,cmd.move).label} → {seasonCard([...state.player,...state.enemy].find(g=>g.key===cmd.target)!.id)!.name}</small></button>})}</div>
 <div className={styles.buttons}><button className={styles.secondary} disabled={busy} aria-pressed={cinematic} onClick={()=>setCinematic(v=>!v)}>{cinematic?'Effects on':'Effects off'}</button>{busy?<button onClick={()=>pending.current?.()}>Skip effects</button>:<><button className={styles.secondary} onClick={()=>{setCommands(teamSuggest(state,'player'));setTargeting(false);setPlanned([]);setManualTargets({});setChosen(state.player.find(f=>f.hp>0)?.key||'player:0')}}>Auto-plan team</button><button className={styles.resolve} onClick={resolve}>Unleash team attacks <ArrowRight size={18}/></button></>}</div>
 </div>:<div className={styles.result}><Sparkles/><h2>{state.status==='won'?'Victory — your team won!':'A new strategy awaits'}</h2><button onClick={()=>{void launch(state.floor)}}>Retry level</button>{state.status==='won'&&worldFloorNumber(state.floor)<10&&<button onClick={()=>{void launch(state.floor+1)}}>Next level <ArrowRight size={17}/></button>}</div>}
 <details className={styles.tactics}><summary>Rival plans & battle recap</summary>{intents.map(cmd=>{const f=state.enemy.find(f=>f.key===cmd.actor)!;return <small key={f.key}>{seasonCard(f.id)!.name} plans {teamMoveInfo(f,cmd.move).label}</small>})}<div role="status" aria-live="polite">{state.log.map((entry,i)=><p key={i}>{entry}</p>)}</div></details>
 {error&&<p role="alert">{error}</p>}</section><footer>{campaign?'Free team campaign preview. No Rune Energy, pack rewards or payments.':'Three-on-three practice preview only. No account changes, Rune Energy, rewards or payments.'}</footer></main></div>;
}
