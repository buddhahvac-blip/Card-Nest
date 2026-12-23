/** Offline foundations only: no API calls, models, persisted jobs or execution. */
export const WORK_TYPES = {
  'payment-mismatch': {agent:'fulfillment', priority:0, label:'Review payment mismatch'},
  'shipment-exception': {agent:'fulfillment', priority:0, label:'Review shipment exception'},
  'inventory-conflict': {agent:'inventory', priority:1, label:'Reconcile stock discrepancy'},
  'supplier-quote': {agent:'supplier', priority:2, label:'Compare supplier offer'},
  'customer-message': {agent:'communications', priority:1, label:'Prepare customer reply'},
  'supplier-message': {agent:'communications', priority:2, label:'Prepare supplier reply'},
  'margin-review': {agent:'profitability', priority:1, label:'Review contribution margin'},
  'market-research': {agent:'competitor', priority:3, label:'Review market evidence'},
  'acquisition-review': {agent:'customer', priority:3, label:'Review customer acquisition'},
  'retention-review': {agent:'retention', priority:3, label:'Review repeat-sales opportunity'},
} as const;
export type WorkKind=keyof typeof WORK_TYPES;
export type WorkSignal={kind:WorkKind; subjectId:string; observedAt:string; sourceVerified:boolean};
export type WorkItem={kind:WorkKind; agent:string; subjectId:string; observedAt:string; label:string; priority:number; status:'review-ready'|'needs-evidence'; canExecute:false};
const opaqueId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const timestamp=(v:unknown):number=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v?Date.parse(v):NaN;
const MAX_INPUT=200, MAX_QUEUE=25;
/** Review plans are not executed tasks. IDs must be opaque; never pass customer names or message text. */
export function planOperations(signals:readonly WorkSignal[], options:{now:string; paused:boolean; limit?:number}) {
 const now=timestamp(options.now),limit=options.limit??MAX_QUEUE;
 if(!Number.isFinite(now)||typeof options.paused!=='boolean'||!Number.isSafeInteger(limit)||limit<1||limit>MAX_QUEUE||!Array.isArray(signals)||signals.length>MAX_INPUT)throw new RangeError('Invalid work planning scope.');
 const byKey=new Map<string,WorkItem>();
 for(const s of signals as readonly WorkSignal[]){
  if(!s||!Object.hasOwn(WORK_TYPES,s.kind)||!opaqueId(s.subjectId)||typeof s.sourceVerified!=='boolean')throw new RangeError('Invalid work signal.');
  const when=timestamp(s.observedAt);if(!Number.isFinite(when)||when>now)throw new RangeError('Invalid evidence timestamp.');
  const role=WORK_TYPES[s.kind],key=s.kind+':'+s.subjectId;
  const item:WorkItem={kind:s.kind,agent:role.agent,subjectId:s.subjectId,observedAt:s.observedAt,label:role.label,priority:role.priority,status:s.sourceVerified?'review-ready':'needs-evidence',canExecute:false};
  const prior=byKey.get(key);
  // Prefer newest evidence; equally recent contradictory claims are held for review.
  if(!prior||item.observedAt>prior.observedAt)byKey.set(key,item);
  else if(item.observedAt===prior.observedAt&&item.status==='needs-evidence')byKey.set(key,item);
 }
 const ordered=[...byKey.values()].sort((a,b)=>a.priority-b.priority||a.observedAt.localeCompare(b.observedAt)||a.kind.localeCompare(b.kind)||a.subjectId.localeCompare(b.subjectId));
 const items=options.paused?[]:ordered.slice(0,limit);
 return {state:options.paused?'paused':'review-plan',items,uniqueCount:ordered.length,duplicateCount:signals.length-ordered.length,deferredCount:ordered.length-items.length,canExecute:false as const};
}
export type InventoryEvidence={sku:string; availableUnits:number; observedAt:string; verified:boolean};
/** Compares one exact SKU's stock counts; never changes store inventory. */
export function reviewInventory(recorded:InventoryEvidence, source:InventoryEvidence, nowIso:string){
 const now=timestamp(nowIso);
 if(!Number.isFinite(now)||!opaqueId(recorded.sku)||recorded.sku!==source.sku)throw new RangeError('Inventory comparison requires an exact shared SKU.');
 for(const row of [recorded,source])if(!Number.isSafeInteger(row.availableUnits)||row.availableUnits<0||row.availableUnits>1_000_000||typeof row.verified!=='boolean'||!Number.isFinite(timestamp(row.observedAt))||timestamp(row.observedAt)>now)throw new RangeError('Invalid inventory evidence.');
 const recent=[recorded,source].every(row=>now-timestamp(row.observedAt)<=24*60*60*1000);
 const verified=recorded.verified&&source.verified&&recent;
 const difference=source.availableUnits-recorded.availableUnits;
 return {sku:recorded.sku,status:!verified?'needs-evidence':difference!==0?'discrepancy':'matched',difference:verified?difference:null,canExecute:false as const};
}
export type MessageCategory='order-issue'|'customer-question'|'supplier-quote'|'supplier-question'|'marketing'|'unknown';
/** Metadata only; no private message content, contacts or sending capabilities. */
export function triageCommunication(category:MessageCategory, verified:boolean){
 if(typeof verified!=='boolean'||!['order-issue','customer-question','supplier-quote','supplier-question','marketing','unknown'].includes(category))throw new RangeError('Invalid inbox category.');
 const route=category==='order-issue'?'fulfillment':category==='supplier-quote'?'supplier':category==='marketing'?'customer':'communications';
 return {route,priority:category==='order-issue'?'urgent':category==='marketing'?'routine':'normal',status:!verified||category==='unknown'?'needs-evidence':'draft-only',canSend:false as const,canExecute:false as const};
}
