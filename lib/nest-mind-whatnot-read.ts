// Bounded, owner-initiated sales observation only. No write or customer scope.
const BASE='https://api.whatnot.com/seller-api/rest/v2';
const MAX_BODY=512_000;
export type WhatnotLine={orderId:string;orderStatus:string;createdAt:string;lineId:string;sku:string|null;title:string;quantity:number};
export type WhatnotSnapshot={status:'observed'|'unavailable';observedAt:string;orders:number;moreOrders:boolean;truncatedItems:boolean;lines:WhatnotLine[];note:string};
type Transport=typeof fetch;
function record(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid record');return v as Record<string,unknown>}
function str(v:unknown,max=200):string{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Invalid field');return v}
function id(v:unknown):string{const s=str(v,128);if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid identifier');return s}
async function page(url:string,token:string,transport:Transport,signal:AbortSignal,limit:number){
 const res=await transport(url,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',redirect:'error',credentials:'omit',signal});
 if(!res.ok||!res.headers.get('content-type')?.includes('application/json')||!res.body)throw Error('Source unavailable');
 const reader=res.body.getReader();const decoder=new TextDecoder();let total=0,body='';
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_BODY)throw Error('Response too large');body+=decoder.decode(value,{stream:true})}body+=decoder.decode()}finally{await reader.cancel().catch(()=>{})}
 const root=record(JSON.parse(body));if(!Array.isArray(root.data)||root.data.length>limit)throw Error('Invalid page');
 if(root.next_cursor!=null&&typeof root.next_cursor!=='string')throw Error('Invalid cursor');
 return {data:root.data,more:typeof root.next_cursor==='string'&&root.next_cursor.length>0};
}
export async function observeWhatnot(token:string,transport:Transport=fetch,now=()=>new Date().toISOString()):Promise<WhatnotSnapshot>{
 const observedAt=now();const failed:WhatnotSnapshot={status:'unavailable',observedAt,orders:0,moreOrders:false,truncatedItems:false,lines:[],note:'No sales verified. Check read-only token access and retry.'};
 if(!/^wn_pat_tk_[A-Za-z0-9_-]+$/.test(token))return failed;
 try{
  const signal=AbortSignal.timeout(15_000);
  const orders=await page(BASE+'/orders?limit=5',token,transport,signal,5);
  const lines:WhatnotLine[]=[];let truncatedItems=false;const seenOrders=new Set<string>(),seenLines=new Set<string>();
  for(const row of orders.data){
   const order=record(row);const orderId=id(order.id);if(seenOrders.has(orderId))throw Error('Duplicate order');seenOrders.add(orderId);
   const orderStatus=str(order.status,80),createdAt=str(order.created_at,80);if(!Number.isFinite(Date.parse(createdAt)))throw Error('Invalid date');
   const items=await page(BASE+'/orders/'+encodeURIComponent(orderId)+'/items?limit=50',token,transport,signal,50);truncatedItems||=items.more;
   for(const raw of items.data){const item=record(raw),lineId=id(item.id);if(id(item.order_id)!==orderId||seenLines.has(orderId+':'+lineId))throw Error('Duplicate or mismatched line');seenLines.add(orderId+':'+lineId);
    const purchased=record(item.purchased_item),quantity=item.quantity;
    if(typeof quantity!=='number'||!Number.isSafeInteger(quantity)||quantity<=0)throw Error('Invalid quantity');
    lines.push({orderId,orderStatus,createdAt,lineId,sku:purchased.sku==null||purchased.sku===''?null:str(purchased.sku,200),title:str(purchased.title,500),quantity});
   }
  }
  return {status:'observed',observedAt,orders:orders.data.length,moreOrders:orders.more,truncatedItems,lines,note:'Recent sample only; quantities include all returned order statuses. No inventory deduction, reconciliation or profit calculation. Verify SKU mapping, cancellations, payments and custody before any stock adjustment.'};
 }catch{return failed}
}
