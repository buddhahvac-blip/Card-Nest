'use client';
import Image from 'next/image';
import {useState} from 'react';
import foil from './foil-pack.module.css';
import {packDefinitions} from '@/lib/catalog';

const premiumDimensions:Record<string,{width:number;height:number}>={hatchling:{width:259,height:339},nest:{width:271,height:341},guardian:{width:264,height:346},royal:{width:270,height:364}};

function Wrapper({pack}:{pack:(typeof packDefinitions)[number]}){
 const [original,setOriginal]=useState(false);
 const dims=original?pack.artCrop:premiumDimensions[pack.id]||pack.artCrop;
 return <div className={`pack-product-art pack-product-${pack.id}`}>
  <div className={foil.foilPack} data-tier={pack.id}>
   <Image src={original?`/art/${pack.file}`:`/art/packs/premium-${pack.id}.webp`}
    alt={`NestRune ${pack.name} Pack — ${pack.tone} illustrated wrapper`}
    width={dims.width} height={dims.height} unoptimized
    sizes="(max-width: 580px) 180px, 240px"
    onError={()=>{if(!original)setOriginal(true)}}/>
   <span className={foil.rim} aria-hidden="true"/><span className={foil.crimp+' '+foil.top} aria-hidden="true"/><span className={foil.crimp+' '+foil.bottom} aria-hidden="true"/>
  </div>
 </div>
}

export default function PackArtwork({packId,hero=false}:{packId?:string;hero?:boolean}){
 if(hero)return <section className={foil.showcase} aria-label="NestRune pack collection">
   <header><span>SEASON ONE · THE FIRST FLIGHT</span><h2>Discover the Foil Collection.</h2><p>Four signature wrappers. One world worth collecting.</p></header>
   <div className={foil.lineup}>{packDefinitions.map(pack=><div key={pack.id} data-tier={pack.id} className={foil.pedestal}><Wrapper pack={pack}/><strong>{pack.name}</strong></div>)}</div>
 </section>;
 const pack=packDefinitions.find(p=>p.id===packId);
 return pack?<Wrapper key={pack.id} pack={pack}/>:null;
}
