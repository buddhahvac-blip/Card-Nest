'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {seasonCard,themeColors} from '@/lib/season-manifest';
import commonArt from '@/data/common-master-art.json';
import {RUNE_DUNGEON_FLOORS,dungeonEnemyRotations,worldFloorNumber,runeWorld} from '@/lib/rune-dungeon';
import {teamBattleStart,teamResolve,teamSuggest,teamTargets,teamMoveInfo,type TeamState,type TeamFighter,type TeamCommand,type TeamMove,type TeamEvent} from '@/lib/rune-team-battle';
import styles from './team-preview.module.css';
const art=commonArt as Record<string,string>;
const roster=Object.keys(art).map(id=>seasonCard(id)!).filter(Boolean);
const rotations=dungeonEnemyRotations(roster,'team-preview-v1');
const START=['tidefin-003','reserved-047','shadowclaw-007'];
const MOVES:TeamMove[]=['strike','skill','special','guard'];
function newBattle(floor:number,team:string[]){return teamBattleStart(floor,team,rotations[String(floor)]);}
function FighterCard({fighter,fx}:{fighter:TeamFighter;fx:TeamEvent|null}){const c=seasonCard(fighter.id)!;return <div className={styles.fighter} data-down={fighter.hp===0} data-fx-role={fx?.target===fighter.key?'target':fx?.actor===fighter.key?'actor':undefined} data-fx-kind={fx&&(fx.actor===fighter.key||fx.target===fighter.key)?fx.kind:undefined} data-side={fighter.key.startsWith('player')?'player':'enemy'} style={{borderColor:themeColors[c.theme]}}>
 <div className={styles.picture}><Image src={art[c.id]||c.avatarUrl||'/art/nestrune-card-back.svg'} alt={c.name+' Guardian'} fill sizes="(max-width: 620px) 27vw, 150px" style={{objectFit:'contain'}}/></div>
 {fx?.target===fighter.key&&<div key={fx.actor+":"+fx.target+":"+fx.kind} className={styles.damageFx} aria-hidden="true">{fx.kind==='damage'?(fx.amount?'−'+fx.amount: 'BLOCKED'):fx.kind==='heal'?'+'+fx.amount+' HP':fx.kind==='guard'?'+'+fx.amount+' GUARD':fx.kind==='haste'?'HASTE':'EXPOSED'}</div>}<div className={styles.fighterCopy}><small>{c.theme} · {c.battleClass}</small><strong>{c.name}</strong><div className={styles.hp} aria-label={fighter.hp+' of '+fighter.maxHp+' HP'}><i style={{width:100*fighter.hp/fighter.maxHp+'%'}}/></div><span>{fighter.hp} / {fighter.maxHp} HP · {fighter.energy} energy</span>{fighter.exposed&&<b>Exposed</b>}{fighter.hp===0&&<b>Resting</b>}</div>
 </div>}
export default function TeamBattlePreview(){
 const [floor,setFloor]=useState(1),[team,setTeam]=useState<string[]>(START),[state,setState]=useState<TeamState>(()=>newBattle(1,START)),[commands,setCommands]=useState<TeamCommand[]>(()=>teamSuggest(newBattle(1,START),'player')),[error,setError]=useState('');
 const [fx,setFx]=useState<TeamEvent|null>(null),[busy,setBusy]=useState(false),[cinematic,setCinematic]=useState(true);
 const [mobilePreview,setMobilePreview]=useState(false),[setupOpen,setSetupOpen]=useState(false);
 const arenaRef=useRef<HTMLElement>(null);
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 useEffect(()=>()=>{timers.current.forEach(clearTimeout)},[]);
 const floorData=RUNE_DUNGEON_FLOORS.find(f=>f.floor===state.floor)!;
 const intents=state.status==='playing'?teamSuggest(state,'enemy'):[];
 function launch(n=floor){if(busy)return;try{const next=newBattle(n,team);setState(next);setCommands(teamSuggest(next,'player'));setError('');setFloor(n);setSetupOpen(false);requestAnimationFrame(()=>arenaRef.current?.scrollIntoView({behavior:'instant',block:'start'}))}catch(e){setError(e instanceof Error?e.message:'Choose three Guardians.');}}
 function update(actor:TeamFighter,move:TeamMove,target?:string){if(busy)return;const available=teamTargets(state,actor,move);if(!available.length)return;setCommands(old=>old.map(c=>c.actor===actor.key?{actor:actor.key,move,target:target||available[0].key}:c));}
 function resolve(){
  if(busy)return;
  try{const next=teamResolve(state,commands);setError('');
   const finish=()=>{setState(next);setCommands(next.status==='playing'?teamSuggest(next,'player'):[]);setFx(null);setBusy(false);timers.current=[]};
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!cinematic||!next.events.length){finish();return;}
   setBusy(true);next.events.forEach((event,i)=>{timers.current.push(setTimeout(()=>setFx(event),i*260))});
   timers.current.push(setTimeout(finish,next.events.length*260));
  }catch(e){setError(e instanceof Error?e.message:'Check your moves.');}
 }
 return <div className={styles.previewShell} data-phone-preview={mobilePreview}><main className={styles.lab}><header className={styles.header}><Link href="/">✧ NestRune</Link><Link href="/rune-dungeon">Back to Rune Dungeon</Link><span>PLAYTEST · NO REWARDS</span><button type="button" className={styles.phoneToggle} aria-pressed={mobilePreview} onClick={()=>setMobilePreview(v=>!v)}>{mobilePreview?'Full-width preview':'Phone-width preview'}</button></header>
 <section className={styles.intro} style={{backgroundImage:`linear-gradient(90deg,#092d34ee,#092d3499),url(${runeWorld(floorData.world).coverArt})`}}><Image className={styles.crest} src="/brand/nestrune-crest.webp" alt="Official NestRune gold crest" width={164} height={164}/><small>RUNE DUNGEON · TEAM COMBAT LAB</small><h1>Three Guardians. One team.</h1><p>All six Guardians share the arena. Choose each Guardian's skill and target, then resolve the round. The fastest Guardians act first. Healing and shielding can support teammates; exposing a rival sets up the next attack.</p><div className={styles.tags}><span>No timers</span><span>No paid advantages</span><span>Practice only</span></div></section>
 <details className={styles.setup} open={setupOpen} onToggle={e=>setSetupOpen(e.currentTarget.open)}><summary>Choose your team and level</summary><p>Pick three distinct Guardians. A Striker, Disruptor and Support make a useful first team.</p><div className={styles.setupGrid}><label>Dungeon level<select disabled={busy} value={floor} onChange={e=>setFloor(Number(e.target.value))}>{RUNE_DUNGEON_FLOORS.map(f=><option key={f.floor} value={f.floor}>{runeWorld(f.world).name} · Level {worldFloorNumber(f.floor)}{f.boss||f.worldBoss?' · Boss':''}</option>)}</select></label>{team.map((id,i)=><label key={i}>Guardian {i+1}<select disabled={busy} value={id} onChange={e=>setTeam(t=>t.map((x,j)=>j===i?e.target.value:x))}>{roster.map(c=><option key={c.id} value={c.id} disabled={team.includes(c.id)&&c.id!==id}>{c.name} · {c.battleClass}</option>)}</select></label>)}</div><button type="button" disabled={busy} onClick={()=>launch()}>Start / restart encounter</button></details>
 <section className={styles.arena} ref={arenaRef}><div className={styles.arenaTitle}><div><small>{runeWorld(floorData.world).name.toUpperCase()} · LEVEL {worldFloorNumber(state.floor)}</small><h2>{floorData.name}</h2></div><b>{busy?'Resolving round…':state.status==='playing'?'Round '+state.round:state.status==='won'?'Victory!':'Try again'}</b></div>
 {(floorData.boss||floorData.worldBoss)&&state.round===1&&<div className={styles.bossBanner}>✧ BOSS ENCOUNTER · PLAN YOUR TEAM ✧</div>}<h3>Rival Guardians</h3><div className={styles.fighterGrid}>{state.enemy.map(f=><FighterCard key={f.key} fighter={f} fx={fx}/>)}</div>
 {intents.length>0&&<div className={styles.intents}><strong>Rival plans</strong>{intents.map(c=><small key={c.actor}>{seasonCard(state.enemy.find(f=>f.key===c.actor)!.id)!.name}: {teamMoveInfo(state.enemy.find(f=>f.key===c.actor)!,c.move).label} → {seasonCard([...state.enemy,...state.player].find(f=>f.key===c.target)!.id)!.name}</small>)}</div>}
 <div className={styles.divider}>✧ YOUR TEAM ✧</div><div className={styles.fighterGrid}>{state.player.map(f=><FighterCard key={f.key} fighter={f} fx={fx}/>)}</div>
 {state.status==='playing'?<><h3>Plan your round</h3><div className={styles.commands}>{state.player.filter(f=>f.hp>0).map(f=>{const cmd=commands.find(c=>c.actor===f.key);if(!cmd)return null;const card=seasonCard(f.id)!;return <div key={f.key} className={styles.command}><strong>{card.name}</strong><label>Skill<select disabled={busy} aria-label={card.name+' skill'} value={cmd.move} onChange={e=>update(f,e.target.value as TeamMove)}>{MOVES.map(move=>{const m=teamMoveInfo(f,move);return <option key={move} value={move} disabled={!m.ready}>{m.label}{m.cost?' · '+m.cost+' energy':''}{!m.ready?' · unavailable':''}</option>})}</select></label><label>Target<select disabled={busy} aria-label={card.name+' target'} value={cmd.target} onChange={e=>update(f,cmd.move,e.target.value)}>{teamTargets(state,f,cmd.move).map(t=><option key={t.key} value={t.key}>{seasonCard(t.id)!.name} · {t.hp} HP</option>)}</select></label><small>{teamMoveInfo(f,cmd.move).effect.toUpperCase()}</small></div>})}</div><div className={styles.buttons}><button className={styles.secondary} disabled={busy} aria-pressed={cinematic} onClick={()=>setCinematic(x=>!x)}>{cinematic?'Cinematic effects: on':'Cinematic effects: off'}</button><button className={styles.secondary} disabled={busy} onClick={()=>setCommands(teamSuggest(state,'player'))}>Suggest moves</button><button type="button" disabled={busy} onClick={resolve}>{busy?'Resolving…':'Resolve round →'}</button></div></>:<div className={styles.result}><h3>{state.status==='won'?'Your whole team won!':'Your team needs a new plan.'}</h3><button onClick={()=>launch(state.floor)}>Retry level</button>{state.status==='won'&&worldFloorNumber(state.floor)<10&&<button onClick={()=>launch(state.floor+1)}>Next level →</button>}</div>}
 {error&&<p role="alert">{error}</p>}<div className={styles.log} role="status" aria-live="polite"><strong>Round recap</strong>{state.log.map((entry,i)=><p key={i}>{entry}</p>)}</div>
 </section><footer>Independent gameplay preview. No account changes, Rune Energy, pack rewards, payments or production gameplay changes.</footer></main></div>;
}
