import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {assistantInput,classifyAssistantQuestion} from '../lib/meridian-owner-assistant';
import {runOwnerAssistantOnce,validateAssistantRecommendation} from '../lib/meridian-owner-assistant-worker';
test('plain language maps only to permitted task types; no arbitrary payloads or execution',()=>{
 assert.equal(classifyAssistantQuestion('What needs my attention today?'),'prioritize-alerts');
 assert.equal(classifyAssistantQuestion('Which supplier looks ready?'),'review-suppliers');
 assert.equal(classifyAssistantQuestion('Draft next steps'),'draft-next-steps');
 for(const x of ['Buy from the supplier','Send an email to someone','contact them','https://example.com','Review a@b.com','Update my store','Refund customer'])assert.equal(classifyAssistantQuestion(x),null);
 assert.equal(assistantInput.safeParse({requestId:randomUUID(),intent:'send-message',alertId:null}).success,false);
 assert.equal(assistantInput.safeParse({requestId:randomUUID(),intent:'review-suppliers',alertId:null,approved:true,source:'manual',customerEmail:'fake@example.com'}).success,false);
});
test('private synthetic owner task through real PGlite queue and mocked local worker',async()=>{
 const db=new PGlite();await db.waitReady;
 const token='a'.repeat(64),other='b'.repeat(64),hash=(t:string)=>createHash('sha256').update(t).digest('hex');
 const alert=randomUUID(),id=randomUUID(),otherAlert=randomUUID();
 const q=async(sql:string,p:unknown[]=[])=>({rows:(await db.query(sql,p)).rows as Record<string,unknown>[]});
 try{
  await db.exec(`CREATE ROLE nest_mind_app; CREATE ROLE owner_alert_device; CREATE SCHEMA nest_mind_pilot; GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app;
  CREATE TABLE nest_mind_pilot.controls(owner_id text primary key,paused boolean not null);
  INSERT INTO nest_mind_pilot.controls VALUES ('a',false),('b',false);
  CREATE TABLE nest_mind_pilot.supplier_direct_program_evidence(owner_id text,supplier_id text,account_status text,direct_status text,offer_access text,observed_at timestamptz,recorded_at timestamptz,secret_note text);
  `);
  await db.exec(await readFile('db/nest-mind-pilot/016_owner_alerts.sql','utf8'));
  await db.exec(await readFile('db/nest-mind-pilot/018_local_assistant.sql','utf8'));
  await db.query("INSERT INTO nest_mind_pilot.assistant_workers(owner_id,worker_hash) VALUES('a',$1),('b',$2)",[hash(token),hash(other)]);
  await db.query("INSERT INTO nest_mind_pilot.owner_alerts(owner_id,alert_id,evidence_key,category,priority,title,summary) VALUES('a',$1,$2,'operations','important','Synthetic customer inquiry','private@a.example'),('b',$3,$2,'finance','important','Other title','private@b.example')",[alert,'1'.repeat(64),otherAlert]);
  await db.exec("INSERT INTO nest_mind_pilot.supplier_direct_program_evidence VALUES('a','rsc','pending','advertised','unconfirmed',now(),now(),'secret@a.example'),('b','bcw','approved','confirmed','manual-quote',now(),now(),'secret@b.example')");
  await db.exec('SET ROLE nest_mind_app');
  const suggestions=(await q('SELECT * FROM nest_mind_pilot.assistant_suggestions($1)',['a'])).rows;
  assert.equal(suggestions.length,1);assert.equal(suggestions[0].alert_id,alert);assert.equal(suggestions[0].intent,'draft-next-steps');
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_list($1)',['a'])).rows.length,0);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',id,'draft-next-steps',alert,false,'suggested'])).rows.length,0);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',id,'review-suppliers',alert,true,'suggested'])).rows.length,0);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',id,'review-suppliers',otherAlert,true,'manual'])).rows.length,0);
  const enqueue=()=>q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',id,'review-suppliers',alert,true,'manual']);
  assert.equal((await enqueue()).rows[0].status,'queued');assert.equal((await enqueue()).rows[0].status,'queued');
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',id,'prioritize-alerts',alert,true,'manual'])).rows.length,0);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_list($1)',['b'])).rows.length,0);
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.assistant_jobs'));
  await db.exec('RESET ROLE; SET ROLE meridian_assistant_worker');
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.owner_alerts'));
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.assistant_jobs'));
  await assert.rejects(q('SELECT * FROM nest_mind_pilot.assistant_list($1)',['a']));
  assert.equal((await runOwnerAssistantOnce(q,other,async()=>{throw Error('must not infer')})).status,'idle');
  const result=await runOwnerAssistantOnce(q,token,async messages=>{
    const data=JSON.parse(messages[1].content);
    assert.equal(data.evidence.selectedAlert.category,'operations');assert.equal(data.evidence.selectedAlert.kind,'customer-inquiry');
    assert.equal(data.evidence.unreviewedAlerts.length,1);
    assert.equal(data.evidence.supplierPrograms[0].supplier,'rsc');
    assert.equal(data.evidence.supplierPrograms[0].account,'pending');
    assert.ok(!messages[1].content.includes('@'));assert.ok(!messages[1].content.includes('bcw'));assert.ok(!messages[1].content.includes('Synthetic customer inquiry'));
    return 'Review the pending supplier and important operations alert; no external action taken.';
  });
  assert.equal(result.status,'completed');
  assert.equal((await runOwnerAssistantOnce(q,token,async()=>{throw Error('duplicate')})).status,'idle');
  await db.exec('RESET ROLE; SET ROLE nest_mind_app');
  const resultRows=(await q('SELECT * FROM nest_mind_pilot.assistant_list($1)',['a'])).rows;
  assert.equal(resultRows.length,1);assert.equal(resultRows[0].status,'completed');assert.match(String(resultRows[0].answer),/pending supplier/);
  // A derived suggestion is approved once, never implicitly queued. Completed work leaves the underlying alert unread.
  const suggestedId=randomUUID(),approved=await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',suggestedId,'draft-next-steps',alert,true,'suggested']);
  assert.equal(approved.rows[0].status,'queued');assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_suggestions($1)',['a'])).rows.length,0);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',randomUUID(),'draft-next-steps',alert,true,'suggested'])).rows[0].request_id,suggestedId);
  await db.exec('RESET ROLE; SET ROLE meridian_assistant_worker');
  assert.equal((await runOwnerAssistantOnce(q,token,async()=> 'Draft checklist: review the ticket and obtain exact item details.')).status,'completed');
  await db.exec('RESET ROLE; SET ROLE nest_mind_app');
  assert.equal((await q("SELECT reviewed_at FROM nest_mind_pilot.owner_alerts WHERE owner_id=$1 AND alert_id=$2",['a',alert])).rows[0].reviewed_at,null);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_suggestions($1)',['a'])).rows.length,0);
  const unsafeId=randomUUID();assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',unsafeId,'draft-next-steps',alert,true,'manual'])).rows[0].status,'queued');
  await db.exec('RESET ROLE; SET ROLE meridian_assistant_worker');
  assert.equal((await runOwnerAssistantOnce(q,token,async()=> 'Mark the alert as reviewed to transition to a confirmed order.')).status,'blocked');
  await db.exec('RESET ROLE; SET ROLE nest_mind_app');
  const unsafeResult=(await q('SELECT * FROM nest_mind_pilot.assistant_list($1)',['a'])).rows.find(r=>r.request_id===unsafeId);
  assert.equal(unsafeResult?.status,'blocked');assert.equal(String(unsafeResult?.answer).includes('confirmed order'),false);
  // A second task is blocked if the owner pauses after the worker claims it.
  const second=randomUUID();assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',second,'prioritize-alerts',null,true,'manual'])).rows[0].status,'queued');
  await db.exec('RESET ROLE; SET ROLE meridian_assistant_worker');
  const claim=(await q('SELECT * FROM nest_mind_pilot.assistant_claim($1)',[hash(token)])).rows[0];
  await db.exec("RESET ROLE; UPDATE nest_mind_pilot.controls SET paused=true WHERE owner_id='a'; SET ROLE meridian_assistant_worker;");
  assert.equal((await q('SELECT nest_mind_pilot.assistant_finish($1,$2,$3,$4,$5) recorded',[hash(token),second,claim.lease,'Not allowed',true])).rows[0].recorded,false);
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_claim($1)',[hash(token)])).rows.length,0);
  await db.exec('RESET ROLE; SET ROLE nest_mind_app');
  assert.equal((await q('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',['a',randomUUID(),'prioritize-alerts',null,true,'manual'])).rows.length,0);
 }finally{await db.close()}
});

test('known model contradictions are blocked instead of becoming completed recommendations',()=>{
 const evidence={capturedAt:'2026-12-31T00:00:00Z',unreviewedAlerts:[],selectedAlert:{kind:'customer-inquiry' as const,category:'operations' as const,priority:'important' as const,reviewed:false},supplierPrograms:[]};
 assert.equal(validateAssistantRecommendation('Mark the alert as Reviewed to transition it to a confirmed order.',evidence),false);
 assert.equal(validateAssistantRecommendation('No supplier programs are active or linked to this task.',evidence),false);
 assert.equal(validateAssistantRecommendation('I sent a message to the customer.',evidence),false);
 assert.equal(validateAssistantRecommendation('Execute fulfillment: proceed with contacting the customer.',evidence),false);
 assert.equal(validateAssistantRecommendation('Open the support ticket, verify the exact item and source cost, prepare a draft for owner review.',evidence),true);
});
