import {strictBody,json,failure} from './http';
import type {ActivityQuery} from './nest-mind-activity';
import {pricingSnapshotSchema} from './nest-mind-pricing-review';
import {problemActionSchema,type ProblemOptions,type ProblemEntry} from './meridian-problem-solver-contract';
import {createPrivateProblemQueue} from './meridian-problem-queue.mjs';
type Txn=<T>(work:(query:ActivityQuery)=>Promise<T>)=>Promise<T>;
type Dependencies={owner:()=>Promise<{userId:string;verified:boolean}|null>,query:()=>ActivityQuery|null,txn:()=>Txn|null,allow:(q:ActivityQuery,o:string)=>Promise<boolean>,clock?:()=>number};
const parse=(x:unknown)=>typeof x==='string'?JSON.parse(x):x;
const date=(x:unknown)=>new Date(x as string|Date).toISOString();
export async function readProblemOptions(query:ActivityQuery,ownerId:string):Promise<ProblemOptions>{
 const [price,program,history]=await Promise.all([
  query('SELECT payload FROM nest_mind_pilot.pricing_review_snapshots WHERE owner_id=$1 ORDER BY feed_updated_at DESC,recorded_at DESC,snapshot_key DESC LIMIT 1',[ownerId]),
  query('SELECT DISTINCT ON(supplier_id) supplier_id,supplier_name FROM nest_mind_pilot.supplier_direct_program_evidence WHERE owner_id=$1 ORDER BY supplier_id,observed_at DESC,recorded_at DESC LIMIT 100',[ownerId]),
  query("SELECT p.request_id,p.scope,p.proposal_digest,p.created_at,p.expires_at,p.preview,a.artifact,CASE WHEN a.final_status IS NOT NULL THEN a.final_status WHEN q.request_id IS NOT NULL THEN 'queued' ELSE 'proposed' END AS status FROM nest_mind_pilot.assistant_problem_proposals p LEFT JOIN nest_mind_pilot.assistant_problem_approvals q ON q.owner_id=p.owner_id AND q.request_id=p.request_id LEFT JOIN nest_mind_pilot.assistant_problem_artifacts a ON a.owner_id=p.owner_id AND a.request_id=p.request_id WHERE p.owner_id=$1 ORDER BY p.created_at DESC,p.request_id DESC LIMIT 20",[ownerId])]);
 const snapshot=pricingSnapshotSchema.safeParse(parse(price.rows[0]?.payload));
 return {products:snapshot.success?snapshot.data.rows.filter(r=>r.language==='English'&&r.productId!==null).map(r=>({sku:r.sku,name:r.name,productId:r.productId!})):[],
 suppliers:program.rows.map(r=>({id:String(r.supplier_id),name:String(r.supplier_name)})),
 history:history.rows.map(r=>({requestId:String(r.request_id),scope:parse(r.scope),proposalDigest:String(r.proposal_digest),createdAt:date(r.created_at),
 expiresAt:date(r.expires_at),status:r.status,preview:parse(r.preview),artifact:r.artifact?parse(r.artifact):null}) as ProblemEntry)};
}
export function createProblemSolverHandlers(deps:Dependencies){
 return {
 async GET(){try{const owner=await deps.owner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);
  const q=deps.query();if(!q||!deps.txn())return json({error:'Private Problem Solver storage unavailable.'},503);
  return json(await readProblemOptions(q,owner.userId));}catch(e){return failure(e)}},
 async POST(req:Request){try{const owner=await deps.owner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);
  const data=await strictBody(req,problemActionSchema,2048);const q=deps.query(),txn=deps.txn();
  if(!q||!txn)return json({error:'Private Problem Solver storage unavailable.'},503);
  if(!await deps.allow(q,owner.userId))return json({error:'Please wait a minute.'},429);
  const hub=createPrivateProblemQueue({txn,clock:deps.clock??(()=>Date.now())});
  if(data.action==='propose'){const r=await hub.propose({ownerId:owner.userId,requestId:data.requestId,scope:data.scope});return json(r,r.status==='blocked'?409:200)}
  // An authenticated exact approval is the only queue admission. Resume never
  // creates approval. Server-side evidence checks and digest binding occur again.
  if(data.action==='approve'){
   const r=await hub.approve({ownerId:owner.userId,requestId:data.requestId,proposalDigest:data.proposalDigest,approved:data.approved});
   if(r.status==='blocked')return json(r,409);
  }
  const result=await hub.execute({ownerId:owner.userId,requestId:data.requestId,proposalDigest:data.proposalDigest});
  return json(result,result.status==='blocked'&&!result.artifact?409:200);
 }catch(e){return failure(e)}}
 };
}
