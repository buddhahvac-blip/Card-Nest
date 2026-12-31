import {z} from 'zod';
import {assistantEvidence,type AssistantIntent} from './meridian-owner-assistant';
export type Evidence=z.infer<typeof assistantEvidence>;
type Category='inquiry'|'supplier'|'finance'|'inventory'|'pricing'|'marketing'|'operations'|'test';
export type Destination='suppliers'|'records'|'pricing'|'alerts'|'support';
type Item={category:Category;count:number;title:string;action:string;checks:string[];destination:Destination;link:string;level:'Do first'|'Then'|'Later'};
const meta:Record<Category,Omit<Item,'category'|'count'|'level'>>={
 inquiry:{title:'Handle customer inquiries',action:'Open the outstanding tickets and identify exactly what each customer requested.',checks:['Verify the exact item, quantity and delivered cost.','Prepare a reply for separate approval.'],destination:'support',link:'Open Support Inbox'},
 supplier:{title:'Find a viable dropship supplier',action:'Review supplier readiness once, rather than repeating an analysis for each alert.',checks:['Check written account and direct-fulfillment approval.','Confirm stock, delivered cost and shipping terms before any purchase.'],destination:'suppliers',link:'Open Suppliers'},
 finance:{title:'Check financial records',action:'Confirm recorded sales, fees and available actual product costs before measuring profit.',checks:[],destination:'records',link:'Open Finance & Inventory'},
 inventory:{title:'Keep inventory secondary for now',action:'Focus on supplier stock and availability, not a physical stock count unless a local order requires it.',checks:[],destination:'records',link:'Open Finance & Inventory'},
 pricing:{title:'Review market evidence',action:'Compare dated market data with verified costs; leave public prices unchanged.',checks:[],destination:'pricing',link:'Open Pricing'},
 marketing:{title:'Review traffic and marketing',action:'Use recorded visits and referrals to identify the next useful improvement.',checks:[],destination:'records',link:'Open Records'},
 operations:{title:'Review other operations',action:'Read the private recommendations and decide whether a specific task needs approval.',checks:[],destination:'alerts',link:'Open Owner Alerts'},
 test:{title:'Test notifications',action:'No business follow-up needed.',checks:[],destination:'alerts',link:'Open Owner Alerts'}
};
const rank:Category[]=['inquiry','supplier','finance','operations','pricing','marketing','inventory','test'];
export function planPriority(input:unknown):Item[] {
 const evidence=assistantEvidence.parse(input);
 const counts=new Map<Category,{count:number;urgent:boolean;review:boolean}>();
 for(const a of evidence.unreviewedAlerts){
  const category:Category=a.kind==='customer-inquiry'?'inquiry':a.category;
  if(category==='test'||a.count===0)continue;
  const last=counts.get(category)??{count:0,urgent:false,review:false};
  counts.set(category,{count:last.count+a.count,urgent:last.urgent||a.priority==='important'||category==='inquiry',review:last.review||a.priority==='review'});
 }
 const items=[...counts.entries()].sort(([a,x],[b,y])=>Number(y.urgent)-Number(x.urgent)||rank.indexOf(a)-rank.indexOf(b));
 let assignedFirst=false;
 return items.map(([category,v])=>{
  const isLater=(!v.urgent&&!v.review)||(!v.urgent&&category==='inventory');
  const level=isLater?'Later':!assignedFirst?'Do first':'Then';
  if(level==='Do first')assignedFirst=true;
  return {category,count:v.count,level,...meta[category]};
 });
}
export function formatPriorityPlan(evidence:unknown):string{
 const plan=planPriority(evidence);
 return plan.length?plan.map(i=>i.level+' · '+i.title+' ('+i.count+' '+(i.count===1?'alert':'alerts')+')\n'+i.action+(i.checks.length?'\n'+i.checks.map(x=>'• '+x).join('\n'):'')).join('\n\n'):'No outstanding business alerts were recorded in this snapshot.';
}
export const draftResponseSchema=z.strictObject({actions:z.array(z.string().trim().min(5).max(160)).min(1).max(4)});
export function parseDraftResponse(raw:string):string|null{
 try{const r=draftResponseSchema.parse(JSON.parse(raw));if(new Set(r.actions.map(s=>s.toLowerCase())).size!==r.actions.length)return null;return r.actions.map(a=>'• '+a).join('\n')}catch{return null}
}
export function supplierPlan(e:Evidence):string {
 if(!e.supplierPrograms.length)return 'No supplier readiness records were supplied. Open Suppliers and obtain verified written terms, stock and delivered cost before recommending a source.';
 return e.supplierPrograms.map(s=>{
  const stale=Date.parse(e.capturedAt)-Date.parse(s.observedAt)>7*86400000 || Date.parse(s.observedAt)>Date.parse(e.capturedAt);
  const next=stale?'Refresh dated evidence.':s.account!=='approved'?'Confirm reseller approval.':s.direct!=='confirmed'?'Confirm direct delivery to the customer.':s.offerAccess!=='authorized-feed'&&s.offerAccess!=='manual-quote'?'Confirm approved cost and stock access.':'Verify exact product stock, delivered cost and terms; no offer is confirmed by this status alone.';
  return '• '+s.supplier+' | Account: '+s.account+'; Direct: '+s.direct+'; Offers: '+s.offerAccess+'; observed '+s.observedAt.slice(0,10)+'. '+next;
 }).join('\n');
}
export type Suggestion={alert_id:string;category:string;priority:string;created_at:string;intent:AssistantIntent;kind:'customer-inquiry'|'business-review';title?:string};
export type Group={category:Category;items:Suggestion[];title:string;destination:Destination;link:string;action:string};
export function groupSuggestions(rows:Suggestion[]):Group[]{
 const seen=new Set<string>(),groups=new Map<Category,Suggestion[]>();
 for(const row of rows){
  if(seen.has(row.alert_id))continue;seen.add(row.alert_id);
  const cat:Category=row.kind==='customer-inquiry'?'inquiry':rank.includes(row.category as Category)?row.category as Category:'operations';
  if(cat==='test')continue;
  groups.set(cat,[...(groups.get(cat)??[]),row]);
 }
 return [...groups.entries()].sort(([a,x],[b,y])=>Number(y.some(r=>r.priority==='important'))-Number(x.some(r=>r.priority==='important'))||rank.indexOf(a)-rank.indexOf(b)).map(([category,items])=>({category,items,...meta[category]}));
}
