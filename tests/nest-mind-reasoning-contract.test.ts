import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reasoningTask,parseLocalRanking,compareOrder,REASONING_SYSTEM_PROMPT} from '../lib/nest-mind-reasoning-contract';
import {prioritizeEvidence} from '../lib/nest-mind-reasoning';
const input={catalogCount:20,freshMarketSkuCount:4,supplierCount:3,unconfirmedUnits:15,missingFeeds:2};
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'nest-mind-commerce-pilot',NEST_MIND_ISOLATED_ONLY:'true',NEST_MIND_REASONING_ENABLED:'true',NEST_MIND_REASONING_BUDGET_CONFIRMED:'true',NEST_MIND_REASONING_API_KEY:'mock-key'};
test('cloud and local comparison use byte-identical system and user message content, no private records',async()=>{
 const task=reasoningTask({...input,...{privateText:'must not be copied'}});
 assert.equal(task.messages[0].content,REASONING_SYSTEM_PROMPT);
 assert.equal(JSON.stringify(task).includes('must not be copied'),false);
 const cloud=await prioritizeEvidence(input,env,async(_url,init)=>{
  assert.deepEqual(JSON.parse(String(init?.body)).messages,task.messages);
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({priorities:task.allowed})}}]}));
 });
 assert.equal(cloud.status,'ai-prioritized');
 assert.deepEqual(parseLocalRanking(JSON.stringify({priorities:task.allowed}),input),cloud.priorities.map(p=>p.id));
});
test('local comparison rejects extra permissions, fabricated or missing actions, duplicates, and non-JSON',()=>{
 const {allowed}=reasoningTask(input);
 for(const raw of ['not JSON','```json\n'+JSON.stringify({priorities:allowed})+'\n```',JSON.stringify({priorities:allowed,canSpend:true}),JSON.stringify({priorities:[...allowed.slice(0,-1),'buy-now']}),JSON.stringify({priorities:allowed.slice(1)}),JSON.stringify({priorities:[...allowed.slice(1),allowed[1]]}),' '.repeat(4097)])assert.equal(parseLocalRanking(raw,input),null);
});
test('identical and reversed rankings score correct pairwise agreement, not accuracy',()=>{
 const {allowed}=reasoningTask(input);
 assert.deepEqual(compareOrder(allowed,allowed),{topMatches:true,agreedPairs:10,totalPairs:10});
 assert.deepEqual(compareOrder([...allowed].reverse(),allowed),{topMatches:false,agreedPairs:0,totalPairs:10});
 assert.throws(()=>compareOrder(allowed.slice(1),allowed),RangeError);
 const current=reasoningTask({...input,freshMarketSkuCount:20,unconfirmedUnits:0,missingFeeds:0});
 assert.deepEqual(current.allowed,['verify-supplier','verify-sales']);
});
