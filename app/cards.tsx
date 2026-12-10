'use client';
import PackArtwork from './pack-artwork';
import Image from 'next/image';
import {useState,useEffect,useRef} from 'react';
import awakening from './awakening.module.css';
import {createAwakeningAudio} from '@/lib/awakening-audio';
import {seasonCard,themeColors} from '@/lib/season-manifest';
import {packDefinitions} from '@/lib/catalog';
import {Sparkles,ArrowRight,RotateCcw,HeartPulse,ShieldCheck,Flame,Droplets,Leaf,Zap,Moon} from 'lucide-react';
import {showcaseFor} from '@/lib/showcase';
import ShowcaseCard from './showcase-card';
import commonMasterArt from '@/data/common-master-art.json';
// Coalesce simultaneous art requests when a card stack is revealed.
let artCache:{value:Record<string,string>;expires:number}|null=null;
let artRequest:Promise<Record<string,string>>|null=null;
function getArt():Promise<Record<string,string>>{
 if(artCache&&artCache.expires>Date.now())return Promise.resolve(artCache.value);
 if(!artRequest)artRequest=(async()=>{
  const response=await fetch('/api/season-art',{cache:'no-store'});
  if(!response.ok)return {};
  const data=await response.json();
  const value:Record<string,string>=data?.art&&typeof data.art==='object'?data.art:{};
  artCache={value,expires:Date.now()+30000};
  return value;
 })().finally(()=>{artRequest=null});
 return artRequest;
}
const legacyBadgeFixes: Record<number,{label:string;Icon:any}>={7:{label:'Support',Icon:HeartPulse},8:{label:'Warden',Icon:ShieldCheck}};
const themeBadgeIcons: Record<string,{label:string;Icon:any;slug:string}>={Ember:{label:'Ember',Icon:Flame,slug:'ember'},Tide:{label:'Tide',Icon:Droplets,slug:'tide'},Bloom:{label:'Bloom',Icon:Leaf,slug:'bloom'},Volt:{label:'Volt',Icon:Zap,slug:'volt'},Mystic:{label:'Mystic',Icon:Sparkles,slug:'mystic'},Shadow:{label:'Shadow',Icon:Moon,slug:'shadow'}};
export function GuardianCard({id,eager=false}:{id:string;eager?:boolean}) {
 const c=seasonCard(id); const fallback=c?.highResolutionArtworkUrl||c?.artworkUrl||''; const [src,setSrc]=useState(fallback);
 const [publishedArt,setPublishedArt]=useState('');
 useEffect(()=>{let active=true;getArt().then(map=>{if(active){setPublishedArt(map[id]||'');setSrc(map[id]||fallback)}}).catch(()=>{if(active)setSrc(fallback)});return()=>{active=false}},[id,fallback]);
 if(!c)return <div className="card-back">Card unavailable</div>;
 if(publishedArt)return <div className={'guardian-card season-art rarity-'+c.rarity} style={{'--guardian':themeColors[c.theme]} as React.CSSProperties}><span className="card-serial">CN1 · {String(c.cardNumber).padStart(3,'0')} · {c.rarity}</span><div className="guardian-image"><img loading={eager?'eager':'lazy'} decoding="async" className="season-art-image" src={src} onError={()=>{setPublishedArt('');setSrc(fallback)}} alt={c.name+' — uploaded Season One artwork'}/></div><div className="guardian-frame"><span>FIRST FLIGHT · {c.theme.toUpperCase()} THEME</span><h3>{c.name}</h3><small>SEASON 01 · {String(c.cardNumber).padStart(3,'0')} / 369</small></div></div>;
 if(showcaseFor(id))return <ShowcaseCard card={c}/>;
 const commonMaster=(commonMasterArt as Record<string,string>)[id];
 if(commonMaster){
  const number=String(c.cardNumber).padStart(3,'0'); const themeFix=themeBadgeIcons[c.theme];
  const cleanFullBleed=c.cardNumber>=22&&c.cardNumber<=50;
  const preLabeledArt=c.cardNumber>=41&&c.cardNumber<=50;
  if(cleanFullBleed)return <div className="guardian-card clean-master-card">
   <Image src={commonMaster} fill quality={92} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':'auto'} sizes="(max-width: 580px) 44vw, (max-width: 900px) 42vw, 340px" alt={`${c.name} — ${c.theme} theme artwork`}/>
   {!preLabeledArt&&<><span className="clean-master-number">{number}</span><span className="clean-master-rarity">{c.rarity.toUpperCase()}</span></>}
  </div>;
  return <div className={`guardian-card common-master-frame theme-${String(c.theme).toLowerCase()}`} style={{'--guardian':themeColors[c.theme]} as React.CSSProperties}>
   <div className="common-master-art"><Image src={commonMaster} fill quality={90} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':'auto'} sizes="(max-width: 580px) 44vw, (max-width: 900px) 42vw, 340px" onError={e=>{if(c.fullCardUrl&&!e.currentTarget.dataset.fallback){e.currentTarget.dataset.fallback='1';e.currentTarget.srcset='';e.currentTarget.src=c.fullCardUrl}}} alt={`${c.name} — ${c.theme} theme artwork`}/><span className="common-master-number">{number}</span><span className="common-master-rarity">{c.rarity.toUpperCase()}</span></div>
   <div className="common-master-title"><span className="common-master-theme">{themeFix&&<themeFix.Icon size={14}/>} {c.theme}</span><strong>{c.name}</strong><span className="common-master-class">{c.battleClass}</span></div>
   <div className="common-master-stats" aria-label={`${c.name} battle stats`}><span><b>HP</b>{c.health}</span><span><b>ATK</b>{c.attack}</span><span><b>DEF</b>{c.defense}</span><span><b>SPD</b>{c.speed}</span></div>
  </div>
 }
 if(c.fullCardUrl){const fix=legacyBadgeFixes[c.cardNumber];const themeFix=c.cardNumber<=11?themeBadgeIcons[c.theme]:null;const needsShadowWash=c.cardNumber===7&&c.theme==='Shadow';const sourceLimited=c.cardNumber<=11;const number=String(c.cardNumber).padStart(3,'0');const showcase640=sourceLimited?`/cards/season-01/${number}/showcase-640.webp`:c.fullCardUrl;const showcase960=sourceLimited?`/cards/season-01/${number}/showcase-960.webp`:c.fullCardUrl;return <div className={`guardian-card approved-card legacy-full-card ${sourceLimited?'source-limited-card common-showcase-card':''} theme-${themeFix?.slug||String(c.theme).toLowerCase()}`}><img loading={eager?'eager':'lazy'} fetchPriority={eager?'high':'low'} decoding="async" className={sourceLimited?'common-showcase-raster':undefined} src={showcase640} srcSet={sourceLimited?`${showcase640} 640w, ${showcase960} 960w`:undefined} sizes={sourceLimited?'(max-width: 580px) 44vw, (max-width: 900px) 42vw, 340px':undefined} width={sourceLimited?640:undefined} height={sourceLimited?854:undefined} onError={e=>{if(sourceLimited&&!e.currentTarget.dataset.fallback){e.currentTarget.dataset.fallback='1';e.currentTarget.srcset='';e.currentTarget.src=c.fullCardUrl!}}} alt={`${c.name} · Season One card ${number} · ${c.theme} theme`} />{needsShadowWash&&<div className="legacy-theme-art-wash shadow" aria-hidden="true"/>}{themeFix&&<div className={`legacy-theme-correction ${themeFix.slug}`} aria-label={`Canonical theme: ${themeFix.label}`}><themeFix.Icon size={17}/><span>{themeFix.label}</span></div>}{fix&&<div className="legacy-class-correction" aria-label={`Corrected battle class: ${fix.label}`}><fix.Icon size={15}/><span>{fix.label}</span></div>}</div>};
 const number=String(c.cardNumber).padStart(3,'0');
 return <div className={'guardian-card season-art rarity-'+c.rarity} style={{'--guardian':themeColors[c.theme]} as React.CSSProperties}>
 <span className="card-serial">CN1 · {number} · {c.rarity}</span><div className="guardian-image">{src?<img loading={eager?'eager':'lazy'} fetchPriority={eager?'high':'low'} decoding="async" className="season-art-image" src={src} onError={()=>setSrc('')} alt={c.name+' — '+c.theme+' theme artwork, awaiting production review'}/>:<div className="undiscovered-art nestrune-card-back-preview"><img loading="lazy" decoding="async" src="/art/nestrune-card-back.svg" alt={`${c.name} artwork coming soon — NestRune card back`} /><span className="undiscovered-overlay"><strong>{c.theme} Theme</strong><span>Guardian art coming soon</span><small>CN1 · {number}</small></span></div>}</div>
 <div className="guardian-frame"><span>FIRST FLIGHT · {c.theme.toUpperCase()} THEME</span><h3>{c.name}</h3><p>{c.lore}</p><small>SEASON 01 · {number} / 369</small></div>{c.foilEligible&&<div className="foil"/>}</div>
}
export function PackReveal({cards,pack,onInspect,onDone,saved=true}:{saved?:boolean;cards:string[];pack:string;onInspect:(id:string)=>void;onDone:()=>void}){
 const [stage,setStage]=useState<'sealed'|'opening'|'draw'>('sealed');
 const [shown,setShown]=useState(0);
 const [sound,setSound]=useState(true);
 const [reduced,setReduced]=useState(false);
 const pointer=useRef<{x:number;y:number;id:number;width:number;progress:number}|null>(null);
 const stageRef=useRef<HTMLDivElement>(null);
 const wrapperRef=useRef<HTMLDivElement>(null);
 const started=useRef(false);
 const audio=useRef<ReturnType<typeof createAwakeningAudio>|null>(null);
 const p=packDefinitions.find(x=>x.id===pack.replace(/^paid-/,'').replace(/-v1$/,''))||packDefinitions[0];
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const sync=()=>setReduced(q.matches);sync();q.addEventListener('change',sync);return()=>q.removeEventListener('change',sync)},[]);
 useEffect(()=>{if(stage!=='opening')return;const t=setTimeout(()=>setStage('draw'),reduced?0:1500);return()=>clearTimeout(t)},[stage,reduced]);
 function cue(kind:'open'|'flip'|'all'){
  if(!sound)return;
  if(!audio.current){
   audio.current=createAwakeningAudio();
   // Unlock inside the first intentional opening gesture for mobile Safari.
   // unlock creates and resumes the context before its first await.
   void audio.current.unlock();
  }
  void audio.current.play(kind);
 }
 function toggleSound(){
  if(sound){audio.current?.stop();setSound(false);return}
  if(!audio.current)audio.current=createAwakeningAudio();
  void audio.current.unlock();setSound(true);
 }
 useEffect(()=>()=>{audio.current?.dispose();audio.current=null},[]);
 function resetGesture(){pointer.current=null;stageRef.current?.style.setProperty('--tear-progress','0');wrapperRef.current?.style.setProperty('--tilt-x','0deg');wrapperRef.current?.style.setProperty('--tilt-y','0deg');}
 function begin(){
  if(stage!=='sealed'||started.current)return;
  started.current=true;resetGesture();cue('open');setStage(reduced?'draw':'opening')
 }
 function revealTo(n:number,all=false){if(n<=shown)return;cue(all?'all':'flip');setShown(Math.min(cards.length,n))}
 const finished=stage==='draw'&&shown===cards.length;
 return <div className={awakening.theater}>
  <div className="eyebrow">THE AWAKENING · {p.name.toUpperCase()} PACK</div>
  <h2 aria-live="polite">{stage==='sealed'?'Awaken your Guardians.':stage==='opening'?'The runes are coming alive…':finished?'Your nest just grew.':'Meet your Guardians.'}</h2>
  {stage!=='draw'?<>
   <div ref={stageRef} data-tier={p.id} className={awakening.stage+' '+(stage==='opening'?awakening.opening:'')}>
    <div className={awakening.circle} aria-hidden="true"/>
    <div className={awakening.energy} aria-hidden="true">{Array.from({length:p.id==='royal'?18:p.id==='guardian'?12:6},(_,i)=><span key={i} style={{'--angle':i*(p.id==='royal'?20:p.id==='guardian'?30:60)+'deg','--delay':(i%4)*.055+'s'} as React.CSSProperties}/>)}</div>
    <div ref={wrapperRef} className={awakening.physicalPack}
      onPointerMove={e=>{if(stage!=='sealed'||reduced||pointer.current||e.pointerType!=='mouse')return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--tilt-y',((e.clientX-r.left)/r.width-.5)*16+'deg');e.currentTarget.style.setProperty('--tilt-x',(.5-(e.clientY-r.top)/r.height)*12+'deg')}}
      onPointerLeave={()=>{if(!pointer.current){wrapperRef.current?.style.setProperty('--tilt-x','0deg');wrapperRef.current?.style.setProperty('--tilt-y','0deg')}}}>
     <div className={awakening.extractedStack} aria-hidden="true"><div/><div/><div><img src="/art/nestrune-card-back.svg" alt="" draggable={false}/></div></div>
     <div className={awakening.foilBody}><PackArtwork packId={p.id}/></div>
     <div className={awakening.foilTop} aria-hidden="true"><PackArtwork packId={p.id}/></div>
     {stage==='sealed'&&<button type="button" className={awakening.tearHandle} aria-label="Tear the top seal — swipe across or press Enter" onClick={e=>{if(e.detail===0)begin()}}
      onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;pointer.current={x:e.clientX,y:e.clientY,id:e.pointerId,width:e.currentTarget.getBoundingClientRect().width,progress:0};e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{const g=pointer.current;if(!g||g.id!==e.pointerId)return;g.progress=Math.max(0,Math.min(1,Math.abs(e.clientX-g.x)/Math.max(g.width*.72,1)));stageRef.current?.style.setProperty('--tear-progress',String(g.progress));}}
      onPointerUp={e=>{const g=pointer.current;if(!g||g.id!==e.pointerId)return;const complete=g.progress>=.80;resetGesture();if(complete)begin()}}
      onPointerCancel={resetGesture} onLostPointerCapture={resetGesture}><span aria-hidden="true" className={awakening.tearGuide}/><span className={awakening.tearLabel}>SWIPE TO TEAR ↔</span></button>}
    </div>
   </div>
   <p className={awakening.hint}>{stage==='sealed'?'Drag across the top seam, or use the Unseal pack button.':'Foil open · sliding out your cards…'}</p>
  </>:<>
   <div className={awakening.progress} aria-live="polite">{shown} / {cards.length} Guardians revealed</div>
   {!finished&&<p className={awakening.hint} style={{fontSize:15,fontWeight:600,margin:"0 0 14px"}}>Tap a face-down card to flip it over and reveal your Guardian.</p>}
   <div className={awakening.grid}>
    {cards.map((id,i)=>{const c=seasonCard(id);const visible=i<shown;const rarityColor:Record<string,string>={common:'#91c4a6',uncommon:'#86bcd5',rare:'#6dbdff',epic:'#d3a1ff',ultra:'#e8c4ff',legendary:'#f9d474'};const color=visible?(rarityColor[c?.rarity||'']||themeColors[c?.theme||'']||'#edc781'):'#edc781';return <button type="button" key={id+':'+i} className={awakening.card} style={{'--element':color} as React.CSSProperties}
     aria-label={visible?'Inspect '+(c?.name||id):'Reveal Guardian '+(i+1)}
     onClick={()=>visible?onInspect(id):revealTo(i+1)}>
     {visible?<><div className={awakening.cardFace} data-rarity={c?.rarity}><GuardianCard id={id}/></div><span className={awakening.caption}>{c?.name||'Guardian'}<small>{c?.theme||''}{c?.rarity?' · '+c.rarity:''}</small></span></>:<div className={awakening.back} style={{position:'relative',overflow:'hidden',gap:'clamp(5px,1.4vw,12px)',background:'repeating-linear-gradient(135deg,transparent 0 26px,#6585bc10 27px,transparent 28px 54px),radial-gradient(ellipse at 50% 40%,#142d58 0%,#091831 48%,#040914 100%)',border:'3px solid #263e65',boxShadow:'inset 0 0 0 1px #9bb5d660,0 8px 22px #0008'}}>
      <span aria-hidden="true" style={{position:'absolute',inset:6,border:'1px solid #7794bb55',borderRadius:8,pointerEvents:'none'}}/>
      <span aria-hidden="true" style={{position:'absolute',inset:'15% 10%',border:'1px solid #698ac13d',borderRadius:'50%',pointerEvents:'none'}}/>
      <Image src="/brand/nestrune-world-logo.webp" width={160} height={160} unoptimized alt="" style={{position:'relative',width:'76%',height:'auto',maxWidth:148,objectFit:'contain',mixBlendMode:'screen',maskImage:'radial-gradient(ellipse at center,#000 63%,transparent 76%)',WebkitMaskImage:'radial-gradient(ellipse at center,#000 63%,transparent 76%)'}}/>
      <strong style={{position:'relative',fontSize:'clamp(16px,3vw,23px)',letterSpacing:'.06em',color:'#e6edf8'}}>NestRune</strong>
      <small style={{position:'relative',fontWeight:700,letterSpacing:'.04em',color:'#bed8fb'}}>Tap to reveal</small>
      <small style={{position:'relative',color:'#9eb0ca'}}>{i+1} / {cards.length}</small>
     </div>}
    </button>})}
   </div>
  </>}
  <div className={awakening.actions}>
   {stage==='sealed'?<button className="gold" onClick={begin}><Sparkles size={17}/>Unseal pack</button>:stage==='opening'?<button className="outline" onClick={()=>setStage('draw')}>Skip animation</button>:!finished?<><button className="gold" onClick={()=>revealTo(shown+1)}>Reveal next Guardian <Sparkles size={17}/></button><button className="outline" onClick={()=>revealTo(cards.length,true)}>Reveal all</button></>:<><button className="gold" onClick={onDone}>See your collection <ArrowRight size={17}/></button><button className="outline" onClick={()=>{started.current=false;resetGesture();setShown(0);setStage('sealed')}}><RotateCcw size={16}/>Replay opening</button></>}
   <button type="button" className="outline" aria-pressed={sound} onClick={toggleSound}>Sound {sound?'on':'off'}</button>
  </div>
  <p className={awakening.note}>{saved?'Your draw is already saved. Replay reveals the same cards.':'Animation demo only. These sample cards are not saved to your collection.'} No purchase, monetary value, or limited-edition claim.</p>
 </div>
}
