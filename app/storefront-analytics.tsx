'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
import {pageCategory,shopClickCategory,referralCategory,type StorefrontAnalytics} from '@/lib/storefront-analytics';
import {getBetaSession} from '@/lib/client-analytics';
function skip(){if(typeof window==='undefined'||navigator.doNotTrack==='1'||navigator.webdriver||(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl)return true;try{if(new URLSearchParams(location.search).get('qa')==='1')sessionStorage.setItem('nestrune_qa','1');return sessionStorage.getItem('nestrune_qa')==='1'||sessionStorage.getItem('cardnest_qa')==='1'}catch{return true}}
function emit(event:StorefrontAnalytics['event'],dimension:string){if(skip())return;const session=getBetaSession();if(!session)return;fetch('/api/storefront-analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,session,dimension}),keepalive:true}).catch(()=>{})}
export default function StorefrontAnalytics(){const pathname=usePathname(),last=useRef<string|null>(null);
 useEffect(()=>{if(!pathname||last.current===pathname)return;last.current=pathname;const page=pageCategory(pathname);if(!page||skip())return;emit('page-view',page);try{if(!sessionStorage.getItem('nestrune_storefront_referral_v1')){sessionStorage.setItem('nestrune_storefront_referral_v1','1');emit('traffic-source',referralCategory(document.referrer,location.origin))}}catch{/* no persistent tracking if storage unavailable */}},[pathname]);
 useEffect(()=>{function click(e:MouseEvent){if(!(e.target instanceof Element)||skip())return;const a=e.target.closest<HTMLAnchorElement>('a[href]');if(!a)return;const path=location.pathname.replace(/\/+$/,'')||'/';const type=shopClickCategory(a.getAttribute('href')??'',location.origin,path,{pokemonContact:!!a.dataset.shopInquiry});if(type)emit('storefront-click',type)}
 function request(){const p=location.pathname.replace(/\/+$/,'');if(p==='/pokemon-collectibles')emit('storefront-click','pokemon-request');if(p==='/one-piece-collectibles')emit('storefront-click','one-piece-request')}
 document.addEventListener('click',click,true);window.addEventListener('nestrune:collector-order-request',request);return ()=>{document.removeEventListener('click',click,true);window.removeEventListener('nestrune:collector-order-request',request)}},[]);
 return null}
