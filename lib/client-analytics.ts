'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';

export type BetaEvent='site-click'|'visit'|'season-view'|'card-view'|'pack-preview'|'theme-select'|'discover-view'|'battle-view'|'my-nest-view'|'support-view'|'favorite'|'wishlist-add'|'share-card'|'feedback-submit'|'showcase-view'|'living-view'|'album-view';

export function getBetaSession(){
 try{
  let id=sessionStorage.getItem('nestrune_beta_session')||sessionStorage.getItem('cardnest_beta_session');
  if(!id)id=crypto.randomUUID();
  sessionStorage.setItem('nestrune_beta_session',id);
  sessionStorage.removeItem('cardnest_beta_session');
  return id
 }catch{return null}
}

export function trackBeta(event:BetaEvent,dimension?:string){
 if(typeof window==='undefined'||navigator.doNotTrack==='1'||navigator.webdriver)return;
 try{
  if(new URLSearchParams(location.search).get('qa')==='1')sessionStorage.setItem('nestrune_qa','1');
  if(sessionStorage.getItem('nestrune_qa')==='1'||sessionStorage.getItem('cardnest_qa')==='1')return;
 }catch{if(new URLSearchParams(location.search).get('qa')==='1')return}
 const id=getBetaSession();if(!id)return;
 const body:Record<string,string>={event,session:id};
 if(dimension)body.dimension=dimension;
 fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true}).catch(()=>{});
}

 
// Only count public routes on the real storefront; never send raw URLs or query strings.
const publicPages:Record<string,string>={'/':'home','/pokemon-collectibles':'pokemon','/one-piece-collectibles':'one-piece','/shop':'shop','/live':'hatch-foil-live','/live/discover':'live-discover','/retail-partners':'retail-partners','/join':'join-beta','/season-one':'season-one','/play':'practice-battle','/guides':'guides','/digital-card-game':'digital-card-game','/rune-dungeon':'rune-dungeon','/about':'about','/showcase':'showcase','/founders':'founders','/albums':'albums','/beta':'beta'};
export function SiteTrafficTracker(){
 const pathname=usePathname();
 const last=useRef<string|null>(null);
 useEffect(()=>{
  if(!['nestrune.app','www.nestrune.app'].includes(location.hostname))return;
  const page=publicPages[pathname]||(pathname.startsWith('/guides/')?'guide-article':undefined);
  if(page&&last.current!==pathname){
   trackBeta('visit','page-'+page);
   if(last.current===null){
    let source='direct-or-unknown';
    try{if(document.referrer){const host=new URL(document.referrer).hostname.toLowerCase();const is=(domain:string)=>host===domain||host.endsWith('.'+domain);if(is('nestrune.app'))source='internal';else if(/(^|\\.)google\\.[a-z.]+$/.test(host))source='google';else if(is('bing.com'))source='bing';else if(is('yahoo.com'))source='yahoo';else if(is('duckduckgo.com'))source='duckduckgo';else if(is('instagram.com'))source='instagram';else if(is('facebook.com')||is('fb.com'))source='facebook';else if(is('tiktok.com'))source='tiktok';else if(is('youtube.com')||is('youtu.be'))source='youtube';else if(is('reddit.com'))source='reddit';else if(is('chatgpt.com')||is('perplexity.ai'))source='ai-search';else source='other-referral';}}catch{}
    trackBeta('visit','source-'+source);
   }
  }
  last.current=pathname;
 },[pathname]);
 useEffect(()=>{
  if(!['nestrune.app','www.nestrune.app'].includes(location.hostname))return;
  const allowed=new Set(["free-packs","compare-packs","explore-world","choose-pack","discover-garden","battle","my-nest","join-beta","sign-in","create-account","pokemon","one-piece","shop","hatch-foil-live","retail-partners","season-one","live-discover","preview-hatchling","preview-nest","preview-guardian","preview-royal","claim-hatchling","claim-nest","claim-guardian","claim-royal"]);
  function click(e:MouseEvent){
   if(!e.isTrusted||!(e.target instanceof Element))return;
   const el=e.target.closest<HTMLElement>('button,a');if(!el||el.matches(':disabled,[aria-disabled=true]'))return;
   let label=el.dataset.trafficClick;
   if(!label&&el instanceof HTMLAnchorElement&&el.origin===location.origin){
    if(el.pathname==='/'&&el.hash==='#packs')label='free-packs';
    else if(el.pathname==='/auth')label=new URL(el.href).searchParams.get('mode')==='signup'?'create-account':'sign-in';
    else label=publicPages[el.pathname];
   }
   if(label&&allowed.has(label))trackBeta('site-click',label);
  }
  document.addEventListener('click',click,true);return()=>document.removeEventListener('click',click,true);
 },[]);
 return null;
}
