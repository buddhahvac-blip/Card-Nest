/** Local-only rehearsal state. Never use this module to authorize real bids or orders. */
export type RehearsalLot={id:string;name:string;kind:'auction'|'fixed';startCents:number;bidCents:number|null;status:'queued'|'featured'|'complete'|'passed'};
export function priceCents(value:string):number|null{
 if(!/^\d{1,5}(\.\d{1,2})?$/.test(value.trim()))return null;
 const [whole,fraction='']=value.trim().split('.');
 const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return cents>=100&&cents<=9999999?cents:null;
}
export function featureLot(lots:RehearsalLot[],id:string){
 if(lots.some(l=>l.status==='featured'))return lots;
 return lots.map(l=>l.id===id&&l.status==='queued'?{...l,status:'featured' as const}:l);
}
export function simulateBid(lots:RehearsalLot[],id:string){
 return lots.map(l=>l.id===id&&l.status==='featured'&&l.kind==='auction'?(l.bidCents??0)>=9999999||l.bidCents!==null&&l.bidCents+100>9999999?l:{...l,bidCents:l.bidCents===null?l.startCents:l.bidCents+100}:l);
}
export function finishLot(lots:RehearsalLot[],id:string,passed=false){
 return lots.map(l=>l.id===id&&l.status==='featured'&&(passed||l.kind==='fixed'||l.bidCents!==null)?{...l,status:passed?'passed' as const:'complete' as const}:l);
}
