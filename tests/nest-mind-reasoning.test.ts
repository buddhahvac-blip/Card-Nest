import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prioritizeEvidence,reasoningConfigured,reasoningReadiness,REASONING_MODEL} from '../lib/nest-mind-reasoning';
const data={catalogCount:62,freshMarketSkuCount:4,supplierCount:8,unconfirmedUnits:73,missingFeeds:2};
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'nest-mind-commerce-pilot',NEST_MIND_ISOLATED_ONLY:'true',NEST_MIND_REASONING_ENABLED:'true',NEST_MIND_REASONING_BUDGET_CONFIRMED:'true',NEST_MIND_REASONING_API_KEY:'mock-key'};
const valid=['verify-supplier','verify-stock','refresh-market','verify-sales','verify-feeds'];
const result=(value:unknown)=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}]}));
test('reasoning disabled, no verified budget and production all fail closed without provider calls',async()=>{
 const forbidden:typeof fetch=async()=>{assert.fail('Provider contacted')};
 for(const e of [{},{...env,NEST_MIND_REASONING_BUDGET_CONFIRMED:'false'},{...env,VERCEL_ENV:'production'},{...env,VERCEL_GIT_COMMIT_REF:'main'},{...env,NEST_MIND_REASONING_API_KEY:'',VERCEL_OIDC_TOKEN:'other-project-token'}]){
  assert.equal(reasoningConfigured(e),false);
  assert.equal((await prioritizeEvidence(data,e,forbidden)).status,'deterministic-only');
 }
});
test('one bounded mock call ranks evidence without business action authority or private record fields',async()=>{
 let calls=0;
 const mock:typeof fetch=async(url,init)=>{
  calls++;assert.equal(url,'https://ai-gateway.vercel.sh/v1/chat/completions');
  const payload=JSON.parse(String(init?.body));assert.equal(payload.model,REASONING_MODEL);assert.equal(payload.max_completion_tokens,1024);assert.equal(payload.tools,undefined);
  assert.equal(JSON.parse(payload.messages[1].content).data.catalogCount,62);
  assert.equal(String(init?.body).includes('private-text'),false);
  return result({priorities:valid});
 };
 const outcome=await prioritizeEvidence({...data,...{privateField:'private-text'}},env,mock);
 assert.equal(calls,1);assert.equal(outcome.status,'ai-prioritized');assert.deepEqual(outcome.priorities.map(p=>p.id),valid);
 assert.equal(outcome.canSpend,false);assert.equal(outcome.canSend,false);assert.equal(outcome.canExecute,false);
});
test('invented, incomplete, duplicate and privileged outputs all fall back',async()=>{
 for(const value of [{priorities:[...valid.slice(0,4),'send-email']},{priorities:valid.slice(1)},{priorities:[...valid.slice(0,4),valid[0]]},{priorities:valid,canSpend:true}]){
  const r=await prioritizeEvidence(data,env,async()=>result(value));
  assert.equal(r.status,'deterministic-only');assert.equal(r.canSpend,false);
 }
});
test('provider failure and impossible counts fail safely',async()=>{
 assert.equal((await prioritizeEvidence(data,env,async()=>new Response('',{status:429}))).status,'deterministic-only');
 await assert.rejects(()=>prioritizeEvidence({...data,freshMarketSkuCount:100},env),RangeError);
});

test('readiness reports every missing gate without secrets or execution permissions',()=>{
 const state=reasoningReadiness({...env,NEST_MIND_REASONING_ENABLED:'false',NEST_MIND_REASONING_BUDGET_CONFIRMED:'false'});
 assert.equal(state.configured,false);
 assert.deepEqual(state.blockers,['Provider spending limit has not been confirmed.','AI trial is disabled.']);
 assert.equal(state.canSpend,false);assert.equal(state.canSend,false);assert.equal(state.canExecute,false);
 assert.equal(JSON.stringify(state).includes('mock-key'),false);
 const allowed=reasoningReadiness(env);
 assert.equal(allowed.configured,true);assert.deepEqual(allowed.blockers,[]);
 assert.equal(reasoningReadiness({...env,VERCEL_GIT_COMMIT_REF:'main'}).configured,false);
 assert.equal(reasoningReadiness({...env,NEST_MIND_REASONING_API_KEY:''}).configured,false);
});
