import {seasonManifest} from './season-manifest';

export const paidGuardianPacks=[
 {id:'paid-hatchling-v1',artPack:'hatchling',name:'Hatchling Discovery',priceCents:99,cards:['reserved-070'],tag:'START SMALL'},
 {id:'paid-nest-v1',artPack:'nest',name:'Nest Discovery',priceCents:299,cards:['reserved-131','reserved-135','reserved-296'],tag:'GROW YOUR NEST'},
 {id:'paid-guardian-v1',artPack:'guardian',name:'Guardian Discovery',priceCents:499,cards:['reserved-073','reserved-132','reserved-204','reserved-291','reserved-120'],tag:'EXPAND YOUR TEAM'},
 {id:'paid-royal-v1',artPack:'royal',name:'Royal Nest Discovery',priceCents:999,cards:['reserved-075','reserved-139','reserved-200','reserved-294','reserved-299','reserved-125','reserved-126'],tag:'ROYAL COLLECTION'}
] as const;

export type PaidGuardianPack=(typeof paidGuardianPacks)[number];
export const paidPackById=(id:string)=>paidGuardianPacks.find(p=>p.id===id);
export const paidPackVersion='fixed-discovery-v1';
export function paidPackContents(p:PaidGuardianPack){
 return p.cards.map(id=>{const card=seasonManifest.find(c=>c.id===id);if(!card)throw Error('Missing Guardian '+id);return {id,name:card.name,rarity:card.rarity,theme:card.theme}});
}
export function paidPackConfigurationMatches(pack:{id:string;count:number;price_cents:number;currency:string;drop_version:string;drops:{card:string;weight:number}[]}){
 const p=paidPackById(pack.id);
 return !!p&&pack.count===p.cards.length&&pack.price_cents===p.priceCents&&pack.currency==='usd'&&pack.drop_version===paidPackVersion&&Array.isArray(pack.drops)&&pack.drops.length===p.cards.length&&pack.drops.every((d,i)=>d.card===p.cards[i]&&d.weight===1);
}
