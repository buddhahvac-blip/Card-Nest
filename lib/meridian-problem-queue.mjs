import {createHash} from 'node:crypto';
// Trusted server-only adapter. Pure calculations with fixed parameterized reads.
// Never connect to production from this standalone draft.
export const POLICY=Object.freeze({version:'problem-queue-v1',approvalAge:900000,marginBps:2000});
const HOUR=3600000,DAY=24*HOUR;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[a-f0-9]{64}$/;
const sku=x=>typeof x==='string'&&/^[A-Z0-9_-]{1,40}$/.test(x);
const id=x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const owner=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const exact=(o,ks)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const iso=x=>x instanceof Date?x.toISOString():typeof x==='string'?x:null;
const ms=x=>x instanceof Date?x.getTime():typeof x==='string'?Date.parse(x):NaN;
const fresh=(t,n,a)=>Number.isFinite(t)&&t<=n&&n-t<=a;
const json=x=>typeof x==='string'?JSON.parse(x):x;
function canonical(x){
 if(x===null||typeof x==='boolean'||typeof x==='string'||Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 if(x&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 throw Error('Not canonical');
}
const digest=x=>createHash('sha256').update(canonical(x)).digest('hex');
function requireScope(s){
 if(exact(s,['intent','sku','productId','destinationRegion','quantity','supplierId'])&&s.intent==='investigate-supplier'&&
  s.sku===null&&s.productId===null&&s.destinationRegion===null&&s.quantity===null&&id(s.supplierId))return s;
 if(!exact(s,['intent','sku','productId','destinationRegion','quantity','supplierId'])||
 !['diagnose-margin','compare-supplier-offers'].includes(s.intent)||!sku(s.sku)||!int(s.productId,1,2147483647)||
 typeof s.destinationRegion!=='string'||!/^[A-Z]{2}$/.test(s.destinationRegion)||!int(s.quantity,1,20)||
 !(s.intent==='diagnose-margin'?id(s.supplierId):s.supplierId===null))throw Error('Invalid private problem scope');
 return s;
}
const assertOwner=(o,r)=>{if(!owner(o)||typeof r!=='string'||!UUID.test(r))throw Error('Verified owner and request UUID required');};
const fields=['stockQuantity','supplierUnitCents','directFreightCents','purchaseTaxAndOtherCents','paymentFixedFeeCents','paymentFeeBps'];
export function computeProjectedMargin(c,q,price){
 if(!exact(c,fields)||!int(c.stockQuantity,q,10000)||!int(c.supplierUnitCents,1,10_000_000)||
 ![c.directFreightCents,c.purchaseTaxAndOtherCents,c.paymentFixedFeeCents].every(x=>int(x,0,10_000_000))||
 !int(c.paymentFeeBps,0,3000)||!int(q,1,20)||!int(price,1,100_000_000))throw Error('Incomplete verified variable cost receipt');
 const qty=BigInt(q),p=BigInt(price),fee=BigInt(c.paymentFeeBps);
 const fixed=BigInt(c.supplierUnitCents)*qty+BigInt(c.directFreightCents)+BigInt(c.purchaseTaxAndOtherCents)+BigInt(c.paymentFixedFeeCents);
 const ceil=(a,b)=>(a+b-1n)/b, floor=(a,b)=>a<0n?(a-b+1n)/b:a/b;
 const calc=r=>{const f=ceil(r*fee,10000n),costs=fixed+f;return {f,costs,contribution:r-costs}};
 const rev=p*qty,out=calc(rev);
 let minimum=ceil(ceil(fixed*10000n,8000n-fee),qty);
 while(calc(minimum*qty).contribution*10000n<minimum*qty*2000n)minimum++;
 return {basis:'market-reference-not-a-sale',currency:'USD',quantity:q,unitMarketReferenceCents:price,projectedRevenueCents:Number(rev),
  allVariableCostsCents:Number(out.costs),percentagePaymentFeeCents:Number(out.f),contributionCents:Number(out.contribution),
  marginBps:Number(floor(out.contribution*10000n,rev)),minimumUnitPriceCents:Number(minimum),
  meets20Percent:out.contribution*10000n>=rev*2000n};
}
export async function readProblemEvidence(query,o,s){
 requireScope(s);if(!owner(o))throw Error('Owner required');
 if(s.intent==='investigate-supplier'){
  const {rows}=await query('SELECT supplier_id,supplier_name,evidence_key,observed_at,account_status,direct_status,offer_access,image_status,evidence_summary,next_step FROM nest_mind_pilot.supplier_direct_program_evidence WHERE owner_id=$1 AND supplier_id=$2 ORDER BY observed_at DESC,recorded_at DESC,evidence_key DESC LIMIT 1',[o,s.supplierId]);
  return {market:null,offers:[],programs:rows.map(p=>({supplierId:p.supplier_id,supplierName:String(p.supplier_name).slice(0,100),evidenceKey:p.evidence_key,observedAt:iso(p.observed_at),account:p.account_status,direct:p.direct_status,offerAccess:p.offer_access,image:p.image_status,programSummary:String(p.evidence_summary??'').slice(0,400),nextStep:String(p.next_step??'').slice(0,400)}))};
 }
 const {rows:p}=await query('SELECT snapshot_key,feed_updated_at,catalog_observed_at,payload FROM nest_mind_pilot.pricing_review_snapshots WHERE owner_id=$1 ORDER BY feed_updated_at DESC,recorded_at DESC,snapshot_key DESC LIMIT 1',[o]);
 const {rows:programs}=await query('SELECT DISTINCT ON(supplier_id) supplier_id,supplier_name,evidence_key,observed_at,account_status,direct_status,offer_access,image_status FROM nest_mind_pilot.supplier_direct_program_evidence WHERE owner_id=$1 AND ($2::text IS NULL OR supplier_id=$2) ORDER BY supplier_id,observed_at DESC,recorded_at DESC,evidence_key DESC LIMIT 100',[o,s.supplierId]);
 const {rows:offers}=await query('SELECT DISTINCT ON(supplier_id) request_id,supplier_id,sku,product_id,market_snapshot_key,quote_reference_hash,destination_region,quantity,observed_at,expires_at,decision,reasons,reviewed_costs,recorded_at FROM nest_mind_pilot.supplier_direct_offer_reviews WHERE owner_id=$1 AND sku=$2 AND product_id=$3 AND destination_region=$4 AND quantity=$5 AND ($6::text IS NULL OR supplier_id=$6) ORDER BY supplier_id,observed_at DESC,recorded_at DESC,request_id DESC LIMIT 100',[o,s.sku,s.productId,s.destinationRegion,s.quantity,s.supplierId]);
 let market=null;
 if(p[0]){const record=p[0], x=json(record.payload), r=Array.isArray(x?.rows)?x.rows.filter(r=>r.sku===s.sku&&r.productId===s.productId):[];
  if(r.length===1)market={snapshotKey:record.snapshot_key,feedUpdatedAt:iso(record.feed_updated_at),catalogObservedAt:iso(record.catalog_observed_at),
   sku:r[0].sku,productId:r[0].productId,language:r[0].language??null,marketReferenceCents:r[0].marketReferenceCents??null,
   marketSourceVerified:typeof r[0].marketSourceUrl==='string'&&/^https:\/\/tcgcsv\.com\/tcgplayer\/(?:3|68|85)\/\d+\/prices$/.test(r[0].marketSourceUrl),
   payloadTimeMatches:ms(record.feed_updated_at)===ms(x.feedUpdatedAt)&&ms(record.catalog_observed_at)===ms(x.catalogObservedAt)};
 }
 return {market,programs:programs.map(p=>({supplierId:p.supplier_id,supplierName:String(p.supplier_name).slice(0,100),evidenceKey:p.evidence_key,
  observedAt:iso(p.observed_at),account:p.account_status,direct:p.direct_status,offerAccess:p.offer_access,image:p.image_status})),
 offers:offers.map(p=>({requestId:p.request_id,supplierId:p.supplier_id,sku:p.sku,productId:Number(p.product_id),
  snapshotKey:p.market_snapshot_key,quoteReferenceHash:p.quote_reference_hash,region:p.destination_region,quantity:Number(p.quantity),
  observedAt:iso(p.observed_at),expiresAt:iso(p.expires_at),recordedAt:iso(p.recorded_at),decision:p.decision,
  previousReasonCount:Array.isArray(json(p.reasons))?json(p.reasons).length:null,reviewedCosts:json(p.reviewed_costs)}))};
}
export function diagnoseProblemEvidence(s,e,n){
 requireScope(s);if(!Number.isFinite(n))throw Error('Trusted time required');
 if(s.intent==='investigate-supplier'){
  const p=e.programs.find(p=>p.supplierId===s.supplierId),reasons=[];
  if(!p)reasons.push('NO_SUPPLIER_EVIDENCE');
  if(!p||p.account!=='approved')reasons.push('ACCOUNT_APPROVAL_NOT_CONFIRMED');
  if(!p||p.direct!=='confirmed')reasons.push('DIRECT_FULFILLMENT_FOR_NESTRUNE_NOT_CONFIRMED');
  if(!p||!fresh(ms(p.observedAt),n,30*DAY))reasons.push('SUPPLIER_TERMS_NEED_REVERIFICATION');
  if(!p||!['manual-quote','authorized-feed'].includes(p.offerAccess))reasons.push('OFFER_ACCESS_NOT_CONFIRMED');
  if(!p||p.image!=='verified')reasons.push('LISTING_IMAGE_RIGHTS_NOT_VERIFIED');
  reasons.push('EXACT_PRODUCT_STOCK_DELIVERED_COSTS_AND_RETURNS_STILL_REQUIRE_VERIFICATION');
  return {schemaVersion:1,scope:s,marketReference:null,decision:'HELD',reasons:[],candidates:[{supplierId:s.supplierId,supplierName:p?.supplierName??s.supplierId,account:p?.account??'unknown',directFulfillment:p?.direct??'unknown',offerAccess:p?.offerAccess??'unknown',imageRights:p?.image??'unconfirmed',termsObservedAt:p?.observedAt??null,offerObservedAt:null,quoteExpiresAt:null,evidence:{programEvidenceKey:p?.evidenceKey??null,offerReviewRequestId:null,snapshotKey:null},decision:'HELD',reasons,calculation:null,programSummary:p?.programSummary??'No recorded program evidence.',nextStep:p?.nextStep??'Obtain verified supplier program terms.'}],canPublish:false,canPurchase:false,canCharge:false,canContact:false,label:'General supplier review only. No product margin or external action authorized.'};
 }
 const m=e.market,marketReasons=[];
 if(!m||!m.payloadTimeMatches||!m.marketSourceVerified||m.language!=='English'||m.sku!==s.sku||m.productId!==s.productId||
  !int(m.marketReferenceCents,1,100_000_000)||!fresh(ms(m.feedUpdatedAt),n,36*HOUR)||!fresh(ms(m.catalogObservedAt),n,36*HOUR))
  marketReasons.push('EXACT_ENGLISH_MARKET_REFERENCE_MISSING_OR_STALE');
 const ps=new Map(e.programs.map(p=>[p.supplierId,p])),os=new Map(e.offers.map(o=>[o.supplierId,o]));
 const ids=[...new Set([...ps.keys(),...os.keys(),...(s.supplierId?[s.supplierId]:[])])].sort();
 const candidates=ids.map(supplierId=>{
  const p=ps.get(supplierId),o=os.get(supplierId),reasons=[...marketReasons];
  if(!p||p.account!=='approved'||p.direct!=='confirmed')reasons.push('DIRECT_SUPPLIER_NOT_CONFIRMED');
  if(!p||!fresh(ms(p.observedAt),n,30*DAY))reasons.push('SUPPLIER_TERMS_NEED_REVERIFICATION');
  if(!p||!['manual-quote','authorized-feed'].includes(p.offerAccess))reasons.push('OFFER_ACCESS_NOT_CONFIRMED');
  if(!p||p.image!=='verified')reasons.push('LISTING_IMAGE_RIGHTS_NOT_CONFIRMED');
  if(!o)reasons.push('NO_EXACT_MATCHING_VERIFIED_OFFER_RECEIPT');
  else{
   // A historical HELD receipt may never be elevated by math. Existing receipt
   // contains decision but omits independent proof of original verification.
   if(o.decision!=='REVIEW_ELIGIBLE'||o.previousReasonCount!==0)reasons.push('PREVIOUS_OFFER_NOT_REVIEW_ELIGIBLE');
   if(!HASH.test(o.quoteReferenceHash)||o.sku!==s.sku||o.productId!==s.productId||o.region!==s.destinationRegion||o.quantity!==s.quantity)
    reasons.push('QUOTE_IDENTITY_MISMATCH');
   if(!m||o.snapshotKey!==m.snapshotKey)reasons.push('OFFER_NOT_REVIEWED_AGAINST_CURRENT_MARKET_SNAPSHOT');
   if(!fresh(ms(o.observedAt),n,24*HOUR)||!(ms(o.expiresAt)>n)||!(ms(o.expiresAt)>ms(o.observedAt)))reasons.push('QUOTE_STALE_OR_EXPIRED');
   if(!o.reviewedCosts||!int(o.reviewedCosts.stockQuantity,s.quantity,10000))reasons.push('STOCK_UNAVAILABLE_OR_UNVERIFIED');
  }
  let calculation=null;
  if(o&&reasons.length===0)try{calculation=computeProjectedMargin(o.reviewedCosts,s.quantity,m.marketReferenceCents);
   if(!calculation.meets20Percent)reasons.push('MARKET_REFERENCE_BELOW_20_PERCENT_MARGIN');
  }catch{reasons.push('DELIVERED_COSTS_INCOMPLETE')}
  return {supplierId,supplierName:p?.supplierName??supplierId,account:p?.account??'unknown',directFulfillment:p?.direct??'unknown',
   offerAccess:p?.offerAccess??'unknown',imageRights:p?.image??'unconfirmed',termsObservedAt:p?.observedAt??null,
   offerObservedAt:o?.observedAt??null,quoteExpiresAt:o?.expiresAt??null,
   evidence:{programEvidenceKey:p?.evidenceKey??null,offerReviewRequestId:o?.requestId??null,snapshotKey:m?.snapshotKey??null},
   decision:reasons.length?'HELD':'INTERNAL_REVIEW_ELIGIBLE',reasons,calculation};
 }).sort((a,b)=>Number(a.decision==='HELD')-Number(b.decision==='HELD')||
  (a.calculation?.allVariableCostsCents??Infinity)-(b.calculation?.allVariableCostsCents??Infinity)||a.supplierId.localeCompare(b.supplierId));
 return {schemaVersion:1,scope:s,marketReference:m&&marketReasons.length===0?{snapshotKey:m.snapshotKey,observedAt:m.feedUpdatedAt,unitCents:m.marketReferenceCents}:null,
  decision:candidates.some(c=>c.decision==='INTERNAL_REVIEW_ELIGIBLE')?'INTERNAL_REVIEW_ELIGIBLE':'HELD',
  reasons:candidates.length?marketReasons:[...marketReasons,'NO_SUPPLIER_EVIDENCE'],candidates,
  canPublish:false,canPurchase:false,canCharge:false,canContact:false,label:'Private evidence report; not an accepted offer, sale or fulfillment.'};
}
const pRow=x=>x?{scope:json(x.scope),evidenceDigest:x.evidence_digest,reportDigest:x.report_digest,proposalDigest:x.proposal_digest,policyVersion:x.policy_version,
 expiresAt:iso(x.expires_at),preview:json(x.preview)}:null;
const blocked=reason=>({status:'blocked',reason});
async function lockOwner(q,o){const {rows}=await q('SELECT nest_mind_pilot.problem_lock_owner($1) AS enabled',[o]);return rows[0]?.enabled===true;}
const readProposal=async(q,o,r)=>pRow((await q('SELECT * FROM nest_mind_pilot.assistant_problem_proposals WHERE owner_id=$1 AND request_id=$2',[o,r])).rows[0]);
const readApproval=async(q,o,r)=>(await q('SELECT proposal_digest,approved_at FROM nest_mind_pilot.assistant_problem_approvals WHERE owner_id=$1 AND request_id=$2',[o,r])).rows[0];
const recordArtifact=async(q,o,r,p,a,status,time)=>{const hash=digest(a);
 const {rows}=await q('INSERT INTO nest_mind_pilot.assistant_problem_artifacts(owner_id,request_id,proposal_digest,artifact_digest,artifact,final_status,completed_at) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7) RETURNING artifact,artifact_digest,final_status',[o,r,p,hash,JSON.stringify(a),status,time]);
 if(rows.length!==1||rows[0].artifact_digest!==hash||digest(json(rows[0].artifact))!==hash||rows[0].final_status!==status)throw Error('Artifact receipt mismatch');return json(rows[0].artifact);};
// txn must be serializable with rollback; authenticated owner/broker is a
// production prerequisite. This standalone adapter creates no credentials.
export function createPrivateProblemQueue({txn,clock=()=>Date.now()}){
 const stamp=t=>new Date(t).toISOString();
 return {
 async propose({ownerId:o,requestId:r,scope:s}){
  assertOwner(o,r);requireScope(s);
  return txn(async q=>{
   const n=clock();if(!await lockOwner(q,o))return blocked('PAUSED_OR_OWNER_MISSING');
   const old=await readProposal(q,o,r);
   if(old)return digest(old.scope)===digest(s)?{status:'proposed',...old}:blocked('REQUEST_ID_SCOPE_COLLISION');
   const e=await readProblemEvidence(q,o,s),preview=diagnoseProblemEvidence(s,e,n),expiresAt=stamp(n+POLICY.approvalAge);
   const evidenceDigest=digest(e),reportDigest=digest(preview),proposalDigest=digest({o,r,s,evidenceDigest,reportDigest,expiresAt,policyVersion:POLICY.version});
   const {rows}=await q('INSERT INTO nest_mind_pilot.assistant_problem_proposals(owner_id,request_id,scope,evidence_digest,report_digest,proposal_digest,policy_version,expires_at,preview) VALUES($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9::jsonb) RETURNING *',[o,r,JSON.stringify(s),evidenceDigest,reportDigest,proposalDigest,POLICY.version,expiresAt,JSON.stringify(preview)]);
   if(rows.length!==1)throw Error('Proposal not persisted');
   return {status:'proposed',...pRow(rows[0])};
  });
 },
 async approve({ownerId:o,requestId:r,proposalDigest:d,approved}){
  assertOwner(o,r);if(approved!==true||typeof d!=='string'||!HASH.test(d))return blocked('EXACT_APPROVAL_REQUIRED');
  return txn(async q=>{
   const n=clock();if(!await lockOwner(q,o))return blocked('PAUSED_OR_OWNER_MISSING');
   const p=await readProposal(q,o,r);
   if(!p||p.proposalDigest!==d||p.policyVersion!==POLICY.version)return blocked('PROPOSAL_MISMATCH');
   const existing=await readApproval(q,o,r);
   if(existing){return existing.proposal_digest===d?{status:'queued'}:blocked('QUEUE_COLLISION')}
   if(ms(p.expiresAt)<=n)return blocked('PROPOSAL_EXPIRED');
   const e=await readProblemEvidence(q,o,p.scope);
   if(digest(e)!==p.evidenceDigest||digest(diagnoseProblemEvidence(p.scope,e,n))!==p.reportDigest)return blocked('EVIDENCE_CHANGED_REVIEW_AGAIN');
   const {rows:a}=await q('INSERT INTO nest_mind_pilot.assistant_problem_approvals(owner_id,request_id,proposal_digest,approved_at) VALUES($1,$2,$3,$4) RETURNING request_id',[o,r,d,stamp(n)]);
   if(a.length!==1)throw Error('Approval did not queue');
   return {status:'queued'};
  });
 },
 async execute({ownerId:o,requestId:r,proposalDigest:d}){
  assertOwner(o,r);
  return txn(async q=>{
   const n=clock();if(!await lockOwner(q,o))return blocked('PAUSED_OR_OWNER_MISSING');
   const a=await readApproval(q,o,r),p=await readProposal(q,o,r);
   if(!a||!p||typeof d!=='string'||!HASH.test(d)||a.proposal_digest!==p.proposalDigest||d!==p.proposalDigest)return blocked('NOT_AUTHORIZED_QUEUE_JOB');
   const {rows}=await q('SELECT artifact,artifact_digest,final_status FROM nest_mind_pilot.assistant_problem_artifacts WHERE owner_id=$1 AND request_id=$2',[o,r]);
   if(rows.length){
    const artifact=json(rows[0].artifact);
    return artifact&&digest(artifact)===rows[0].artifact_digest?{status:rows[0].final_status,artifact,idempotent:true}:blocked('ARTIFACT_RECEIPT_MISSING');
   }
   let status='blocked',artifact;
   if(p.policyVersion!==POLICY.version||ms(p.expiresAt)<=n||!fresh(ms(a.approved_at),n,POLICY.approvalAge))
    artifact={kind:'blocked-private-task',reason:'APPROVAL_EXPIRED',externalActionsExecuted:false,unresolvedBusinessAction:true};
   else{
    const e=await readProblemEvidence(q,o,p.scope),report=diagnoseProblemEvidence(p.scope,e,n);
    if(digest(e)!==p.evidenceDigest||digest(report)!==p.reportDigest)
     artifact={kind:'blocked-private-task',reason:'EVIDENCE_CHANGED_REVIEW_AGAIN',externalActionsExecuted:false,unresolvedBusinessAction:true};
    else{status='completed';artifact={kind:'private-problem-report',report,approvedProposalDigest:p.proposalDigest,evidenceDigest:p.evidenceDigest,createdAt:stamp(n),
     externalActionsExecuted:false,unresolvedBusinessAction:true}}
   }
   const stored=await recordArtifact(q,o,r,p.proposalDigest,artifact,status,stamp(n));
   return {status,artifact:stored,idempotent:false};
  });
 }
 };
}
