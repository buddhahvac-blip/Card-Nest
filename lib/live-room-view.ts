export type RoomLot={id:string;name:string;kind:'fixed'|'auction';start_cents:number;duration_seconds:number;status:string;ends_at:string|null;high_cents:number|null;yourHighBid:boolean};
export type RoomView={id:string;title:string;status:string;channelName?:string;isHost:boolean;serverTime:string;lots:RoomLot[];practiceOnly:true};
export function nextPracticeBid(lot:{kind:string;start_cents:number;high_cents:number|null}){
 if(lot.kind==='fixed')return lot.high_cents===null?lot.start_cents:null;
 const next=lot.high_cents===null?lot.start_cents:lot.high_cents+100;
 return next<=10000000?next:null;
}
