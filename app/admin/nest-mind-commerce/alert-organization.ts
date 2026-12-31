// Classification mirrors the private iPhone inbox. No stored priorities or review state are rewritten.
export type OwnerAlert={alert_id:string;category:string;priority:string;title:string;summary:string;created_at:string;reviewed_at:string|null};
const dashboard='https://card-nest-git-nest-mind-commerce-pilot-buddhahvac-3696.vercel.app/admin/nest-mind-commerce';
const support='https://nestrune.app/#Support%20Inbox';
export const categories={
 inquiry:{label:'Customer inquiries',action:'Review the ticket in the private Support Inbox, confirm the product, then decide how to respond.',href:support,link:'Open Support Inbox'},
 supplier:{label:'Suppliers',action:'Check supplier approval, stock, shipping and actual delivered cost before committing.'},
 pricing:{label:'Pricing and products',action:'Review the dated market evidence and verified costs before approving any price change.'},
 finance:{label:'Finance',action:'Check the underlying records and confirmed costs before drawing a profit conclusion.'},
 inventory:{label:'Inventory',action:'Check whether this needs attention under the current dropshipping plan.'},
 marketing:{label:'Marketing and traffic',action:'Review the evidence before choosing a marketing change.'},
 operations:{label:'Operations',action:'Review the recommendation and decide whether any follow-up is needed.'},
 test:{label:'Test notifications',action:'No business follow-up is needed.'},
 other:{label:'Other updates',action:'Review the recommendation in the private dashboard.'}
} satisfies Record<string,{label:string;action:string;href?:string;link?:string}>;
export type Category=keyof typeof categories;
export type Bucket='action'|'review'|'routine'|'reviewed';
export type Filter=Category|'all';
export const keys=Object.keys(categories) as Category[];
export function category(a:OwnerAlert):Category{
 if(a.category==='operations'&&/\b(?:purchase|customer) inquir(?:y|ies)\b|\bquote requests?\b/i.test(String(a.title)))return 'inquiry';
 return keys.includes(a.category as Category)?a.category as Category:'other';
}
export function group(a:OwnerAlert):Bucket{
 if(a.reviewed_at)return 'reviewed';
 if(category(a)==='inquiry'||a.priority==='important')return 'action';
 if(a.priority==='review')return 'review';
 return 'routine';
}
export function details(a:OwnerAlert){
 const key=category(a),meta: {label:string;action:string;href?:string;link?:string}=categories[key],bucket=group(a);
 return {...meta,href:meta.href||dashboard,link:meta.link||'Open private dashboard',key,bucket,status:bucket==='action'?'Needs attention':bucket==='review'?'Review when ready':bucket==='reviewed'?'Reviewed':'For your information',
 nextStep:a.reviewed_at?'Already reviewed. Any business follow-up must still be completed separately.':bucket==='routine'?'No immediate action required.':meta.action};
}
export function organize(rows:OwnerAlert[],filter:Filter='all'){
 const buckets:Record<Bucket,OwnerAlert[]>={action:[],review:[],routine:[],reviewed:[]};
 const counts=Object.fromEntries(['all',...keys].map(k=>[k,0])) as Record<Filter,number>;
 for(const a of rows){
  if(!a||typeof a!=='object')continue;
  const k=category(a);counts[k]++;counts.all++;
  if(filter==='all'||filter===k)buckets[group(a)].push(a);
 }
 const order=(a:OwnerAlert,b:OwnerAlert)=>Number(category(b)==='inquiry')-Number(category(a)==='inquiry')||(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0);
 for(const items of Object.values(buckets))items.sort(order);
 return {buckets,counts,unreadAttention:buckets.action.length+buckets.review.length};
}
