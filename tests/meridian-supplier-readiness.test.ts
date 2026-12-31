import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readMeridianSupplierReadiness,safeRecordedSource,summarizeSupplierCandidates} from '../lib/meridian-supplier-readiness';
const now='2026-12-31T12:00:00Z';
const row=(id:string,name:string,account:string,direct:string,source='https://www.aent.com/distribution',date='2026-12-30T00:00:00Z')=>({supplier_id:id,supplier_name:name,observed_at:date,source_url:source,account_status:account,direct_status:direct,offer_access:'unconfirmed',image_status:'unconfirmed',evidence_summary:'Verified recorded terms only.',next_step:'Verify exact stock, terms and costs.',quote_count:0});
test('ranks existing candidates without inventing stock, cost, authorization or a supplier',()=>{
 const r=summarizeSupplierCandidates([row('cinereplicas','Cinereplicas','onboarding-available','not-supported','https://mail.google.com/mail/u/0/?private=1#inbox'),row('bcw','BCW Supplies','pending','unknown'),row('alliance-entertainment','Alliance Entertainment','onboarding-available','advertised'),row('rsc','RSC','pending','advertised','https://www.bbb.org/report')],now);
 assert.deepEqual(r.candidates.map(x=>x.id),['rsc','alliance-entertainment','bcw','cinereplicas']);assert.equal(r.confirmedPrograms,0);assert.equal(r.quoteCount,0);assert.equal(r.canPurchase,false);assert.match(r.candidates[0].stockCost,/unknown/);assert.equal(r.candidates[3].actionable,false);assert.equal(r.candidates[3].source,null);
});
test('stale and future observations stay unapproved, dedup chooses latest',()=>{
 const r=summarizeSupplierCandidates([row('rsc','RSC','approved','confirmed','https://www.bbb.org/report','2026-10-01T00:00:00Z'),row('bcw','BCW Supplies','pending','unknown'),row('bcw','BCW Supplies','approved','confirmed','https://www.bcwsupplies.com/program','2026-12-30T10:00:00Z'),row('future','Future','approved','confirmed','https://www.aent.com/distribution','2027-01-01T00:00:00Z')],now);
 assert.equal(r.candidates.length,2);assert.equal(r.candidates[0].id,'bcw');assert.equal(r.confirmedPrograms,1);assert.match(r.candidates[1].status,/Historical/);assert.equal(r.canSend,false);
});
test('source URLs cannot expose mailbox, auth, credentials or query/hash data',()=>{
 for(const url of ['https://mail.google.com/mail/u/0/#inbox','https://www.aent.com/?auth=secret','https://www.aent.com/account/login','https://www.aent.com/%6cogin','https://x:y@www.aent.com/report','https://www.aent.com.evil.invalid/report','http://www.aent.com/report'])assert.equal(safeRecordedSource('alliance-entertainment',url),null);
 assert.equal(safeRecordedSource('alliance-entertainment','https://www.aent.com/distribution'),'https://www.aent.com/distribution');
});
test('read-only owner-scoped query does not request mailbox or customer data and empty is clear',async()=>{
 const res=await readMeridianSupplierReadiness(async(sql,params)=>{assert.match(sql,/^SELECT/);assert.match(sql,/p.owner_id=\$1/);assert.match(sql,/r.owner_id=\$1/);assert.deepEqual(params,['synthetic-owner']);assert.doesNotMatch(sql,/customer|email|message_id|credential/);return {rows:[]}},'synthetic-owner',now);
 assert.deepEqual(res.candidates,[]);assert.equal(res.canPublish,false);
});
