'use client';

import {useState} from 'react';
import {CheckCircle2, ChevronDown, Layers, PackageOpen, RotateCcw} from 'lucide-react';
import {seasonCard} from '@/lib/season-manifest';
import {packDefinitions} from '@/lib/catalog';
import {paidPackById} from '@/lib/paid-guardian-packs';
import {GuardianCard} from './cards';
import styles from './my-nest-collection.module.css';

type Award={card:string;quantity?:number;catalogCode?:string;serials?:string[]};
export type SavedOpening={id?:string;pack:string;cards:string[];created?:string};
type Props={cards:Award[];openings:SavedOpening[];onInspect:(id:string)=>void;onReplay:(opening:SavedOpening)=>void;onSeason:()=>void;onFindPacks:()=>void};

function Character({id,award,onInspect}:{id:string;award?:Award;onInspect:(id:string)=>void}){
 const card=seasonCard(id);
 if(!card)return <article className={styles.character}><div className={styles.missing}>Saved Guardian<br/>{id}</div><p>Card details currently unavailable.</p></article>;
 return <article className={styles.character}>
  <button className={styles.art} onClick={()=>onInspect(id)} aria-label={'Inspect '+card.name}>
   <GuardianCard id={id}/>
  </button>
  <h3>{card.name}</h3>
  <p>{card.theme} · {card.rarity}{award?<> · {award.quantity??1} {(award.quantity??1)===1?'copy':'copies'}</>:null}</p>
  {award?.catalogCode&&<small>Catalog {award.catalogCode}</small>}
  {!!award?.serials?.length&&<small>Serial {award.serials[0]}{award.serials.length>1?' +'+(award.serials.length-1)+' more':''}</small>}
 </article>;
}

export default function MyNestCollection({cards,openings,onInspect,onReplay,onSeason,onFindPacks}:Props){
 const [tab,setTab]=useState<'packs'|'guardians'>('packs');
 const [selected,setSelected]=useState<string|null>(null);
 const [collapsed,setCollapsed]=useState(false);
 const openingKey=(opening:SavedOpening,index:number)=>opening.id??opening.pack+':'+index;
 const activeKey=openings.some((opening,i)=>openingKey(opening,i)===selected)?selected:openings.length?openingKey(openings[0],0):null;
 const copyCount=cards.reduce((sum,card)=>sum+(card.quantity??1),0);
 return <section className={styles.vault} aria-label="My saved collection">
  <div className={styles.heading}><div><div className="eyebrow">MY COLLECTION · FIRST FLIGHT</div><h2>Your Guardians</h2><p>Every discovery has a home here. Tap any card to meet your Guardian up close.</p></div><span className={styles.seal}><CheckCircle2 size={16}/> Saved to your account</span></div>
  <div className={styles.stats}>
   <div><strong>{cards.length}</strong><span>Unique Guardians</span></div>
   <div><strong>{copyCount}</strong><span>Collected cards</span></div>
   <div><strong>{openings.length}{openings.length===100?'+':''}</strong><span>Opened packs</span></div>
  </div>
  <div className={styles.tabs} aria-label="Collection view">
   <button type="button" aria-pressed={tab==='packs'} onClick={()=>setTab('packs')}><PackageOpen size={18}/> Opened packs</button>
   <button type="button" aria-pressed={tab==='guardians'} onClick={()=>setTab('guardians')}><Layers size={18}/> All Guardians</button>
  </div>
  {tab==='packs'?<div className={styles.packs}>
   {openings.length?openings.map((opening,index)=>{
    const key=openingKey(opening,index), expanded=activeKey===key&&!collapsed;
    const paid=paidPackById(opening.pack);
    const pack=packDefinitions.find(p=>p.id===(paid?.artPack||opening.pack));
    const packName=paid?paid.name+' Pack':pack?pack.name+' Pack':'Saved pack';
    return <article className={styles.pack} key={key}>
     <button type="button" className={styles.packHeader} aria-expanded={expanded} aria-controls={'saved-pack-'+index} onClick={()=>{setSelected(key);setCollapsed(expanded)}}>
      {pack&&<img className={styles.wrapper} src={'/art/'+pack.file} alt="" loading="lazy"/>}
      <span className={styles.packText}><span className={styles.kicker}>{index===0?'LATEST DISCOVERY':'SAVED DISCOVERY'}</span><strong>{packName}</strong><span>{opening.cards.length} {opening.cards.length===1?'Guardian':'Guardians'}{opening.created?' · '+new Date(opening.created).toLocaleDateString():''}</span></span>
      <ChevronDown size={22} className={expanded?styles.expanded:''} aria-hidden="true"/>
     </button>
     {expanded&&<div className={styles.packContents} id={'saved-pack-'+index}>
      <div className={styles.grid}>{opening.cards.map((id,i)=><Character key={id+':'+i} id={id} onInspect={onInspect}/>)}</div>
      <button type="button" className="outline" onClick={()=>onReplay(opening)}><RotateCcw size={16}/> Replay opening</button>
      <p className={styles.note}>Replay reveals the same saved cards.</p>
     </div>}
    </article>;
   }):<div className={styles.empty}><PackageOpen size={32}/><h3>No saved openings yet</h3><p>Open an available free pack and your discoveries will appear here.</p><button className="gold" onClick={onFindPacks}>Find free packs</button></div>}
  </div>:<div className={styles.all}>
   {cards.length?<div className={styles.grid}>{cards.map(award=><Character key={award.card} id={award.card} award={award} onInspect={onInspect}/>)}</div>:<div className={styles.empty}><Layers size={32}/><h3>Your collection is waiting</h3><p>Your saved Guardians will appear here when you open a pack.</p><button className="gold" onClick={onFindPacks}>Find free packs</button></div>}
  </div>}
  <button className={styles.season} onClick={onSeason}>Explore Season One · {cards.length} / 369 Guardians ↗</button>
 </section>;
}
