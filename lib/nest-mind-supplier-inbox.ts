import {createHash,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import type {ActivityQuery} from './nest-mind-activity';

const SOURCES={
 'https://bobateatcg.com/products/pokemon-tcg-destined-rivals-booster-box':{sku:'E09',supplier:'boba-tea-tcg'},
 'https://bobateatcg.com/products/pokemon-tcg-surging-sparks-elite-trainer-box':{sku:'E14',supplier:'boba-tea-tcg'},
 'https://zulusgames.com/collections/booster-bundle/products/pokemon-tcg-30th-celebration-booster-bundle':{sku:'E02',supplier:'zulus-games'},
 'https://cashcardsunlimited.com/collections/pokemon-sealed-product/products/pokemon-scarlet-violet-destined-rivals-booster-bundle':{sku:'E08',supplier:'cash-cards-unlimited'}
} as const;
const sourceKeys=Object.keys(SOURCES) as [keyof typeof SOURCES,...(keyof typeof SOURCES)[]];
const quoteSchema=z.strictObject({
 messageId:z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
 sourceUrl:z.enum(sourceKeys),
 quotedAt:z.iso.date().nullable(),
 unitPriceCents:z.number().int().positive().max(100_000_000).nullable(),
 reportedQuantity:z.number().int().positive().max(100_000).nullable()
});
export const supplierInboxReceiptSchema=z.strictObject({
 version:z.literal(1),
 executionId:z.string().regex(/^[0-9]{1,20}$/),
 observedAt:z.iso.datetime({precision:3}),
 matchedMessages:z.number().int().min(0).max(10),
 candidates:z.array(quoteSchema).max(40)
});
export type SupplierInboxReceipt=z.infer<typeof supplierInboxReceiptSchema>;
type Candidate={evidence_ref:string;sku:string;supplier:string;quoted_on:string|null;unit_price_cents:number|null;reported_quantity:number|null};
export function normalizeSupplierInboxReceipt(raw:unknown,now:string){
 const receipt=supplierInboxReceiptSchema.parse(raw);
 const ts=Date.parse(receipt.observedAt),current=Date.parse(now);
 if(!Number.isFinite(current)||new Date(current).toISOString()!==now||ts>current||current-ts>24*60*60*1000)throw new RangeError('Receipt is stale or future-dated');
 const seen=new Set<string>(),messageIds=new Set<string>();
 const candidates:Candidate[]=receipt.candidates.map(q=>{
  const source=SOURCES[q.sourceUrl];
  if(q.quotedAt&&q.quotedAt>receipt.observedAt.slice(0,10))throw new RangeError('Future quote date');
  const key='q_'+createHash('sha256').update(q.messageId+'\n'+q.sourceUrl).digest('hex');
  if(seen.has(key))throw new RangeError('Duplicate quote evidence');
  seen.add(key);messageIds.add(q.messageId);
  return {evidence_ref:key,sku:source.sku,supplier:source.supplier,quoted_on:q.quotedAt,unit_price_cents:q.unitPriceCents,reported_quantity:q.reportedQuantity};
 });
 if(messageIds.size>receipt.matchedMessages)throw new RangeError('Quote evidence exceeds matched messages');
 return {executionId:receipt.executionId,observedAt:receipt.observedAt,matchedMessages:receipt.matchedMessages,candidates};
}
export async function ingestSupplierInboxReceipt(query:ActivityQuery,ownerId:string,raw:unknown,now:string){
 if(!ownerId||ownerId.length>200)throw new RangeError('Owner binding required');
 const r=normalizeSupplierInboxReceipt(raw,now);
 // The owner pause control is fail-closed; no owner-selected task is overwritten.
 // One statement atomically records receipt, immutable draft evidence, and review tasks.
 const result=await query(`WITH enabled AS (
 SELECT owner_id FROM nest_mind_pilot.controls WHERE owner_id=$1 AND paused=false FOR SHARE
 ), receipt AS (
 INSERT INTO nest_mind_pilot.supplier_inbox_receipts(owner_id,execution_id,observed_at,matched_messages,candidate_count)
 SELECT owner_id,$2,$3,$4,$5 FROM enabled ON CONFLICT(owner_id,execution_id) DO NOTHING RETURNING owner_id,execution_id
 ), candidates AS (
 SELECT * FROM jsonb_to_recordset($6::jsonb) AS d(evidence_ref text,sku text,supplier text,quoted_on date,unit_price_cents integer,reported_quantity integer)
 ), new_drafts AS (
 INSERT INTO nest_mind_pilot.supplier_quote_drafts(owner_id,evidence_ref,source_execution_id,sku,supplier,quoted_on,unit_price_cents,reported_quantity)
 SELECT r.owner_id,d.evidence_ref,r.execution_id,d.sku,d.supplier,d.quoted_on,d.unit_price_cents,d.reported_quantity FROM receipt r CROSS JOIN candidates d
 ON CONFLICT(owner_id,evidence_ref) DO NOTHING RETURNING owner_id,evidence_ref
 ), new_tasks AS (
 INSERT INTO nest_mind_pilot.tasks(owner_id,kind,subject_id,observed_at,source_verified,status)
 SELECT owner_id,'supplier-quote',evidence_ref,$3,false,'needs-evidence' FROM new_drafts
 ON CONFLICT(owner_id,kind,subject_id) DO NOTHING RETURNING task_id
 )
 SELECT EXISTS(SELECT 1 FROM enabled) AS enabled,EXISTS(SELECT 1 FROM receipt) AS receipt_saved,
 (SELECT count(*)::int FROM new_drafts) AS drafts,(SELECT count(*)::int FROM new_tasks) AS tasks`,
 [ownerId,r.executionId,r.observedAt,r.matchedMessages,r.candidates.length,JSON.stringify(r.candidates)]);
 const row=result.rows[0];
 if(!row||typeof row.enabled!=='boolean'||typeof row.receipt_saved!=='boolean'||!Number.isSafeInteger(row.drafts)||!Number.isSafeInteger(row.tasks))throw new Error('Receipt result unavailable');
 return {status:!row.enabled?'paused':row.receipt_saved?'recorded':'duplicate',drafts:Number(row.drafts),tasks:Number(row.tasks),canSpend:false as const,canSend:false as const,canExecute:false as const};
}
export function supplierInboxOwner(env:Record<string,string|undefined>,authorization:string|null):string|null{
 // Dedicated scoped credential only; never accept a general cron key or production traffic.
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='nest-mind-commerce-pilot'||env.NEST_MIND_ISOLATED_ONLY!=='true'||env.DATABASE_URL||env.NEST_MIND_SUPPLIER_INGEST_ENABLED!=='true')return null;
 const secret=env.NEST_MIND_SUPPLIER_INGEST_SECRET,owner=env.NEST_MIND_SUPPLIER_INGEST_OWNER_ID;
 if(!secret||secret.length<32||!owner||owner.length>200||!authorization)return null;
 const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(authorization);
 return expected.length===actual.length&&timingSafeEqual(expected,actual)?owner:null;
}

export async function listSupplierInboxEvidence(query:ActivityQuery,ownerId:string){
 if(!ownerId||ownerId.length>200)throw new RangeError('Owner binding required');
 const [receiptResult,draftResult]=await Promise.all([
  query(`SELECT execution_id,observed_at,matched_messages,candidate_count,recorded_at
   FROM nest_mind_pilot.supplier_inbox_receipts WHERE owner_id=$1 ORDER BY recorded_at DESC,execution_id DESC LIMIT 10`,[ownerId]),
  query(`SELECT evidence_ref,source_execution_id,sku,supplier,quoted_on,unit_price_cents,reported_quantity,recorded_at
   FROM nest_mind_pilot.supplier_quote_drafts WHERE owner_id=$1 ORDER BY recorded_at DESC,evidence_ref LIMIT 25`,[ownerId])
 ]);
 return {receipts:receiptResult.rows,drafts:draftResult.rows,canSpend:false as const,canSend:false as const,canExecute:false as const};
}
