/** Preview-only bounded AI prioritization. Models never receive credentials, raw business
 * records or instructions from external content; their output cannot authorize actions. */
export const REASONING_MODEL='openai/gpt-5-mini';
const SAFE={canSpend:false as const,canSend:false as const,canExecute:false as const};
const ACTIONS={
 'verify-stock':'Confirm physical custody and available stock before listing or fulfilling.',
 'verify-supplier':'Verify supplier identity, exact SKU quotes, minimums and Hawaii freight.',
 'refresh-market':'Obtain current exact-SKU market references and validate local resale costs.',
 'verify-sales':'Connect authorized sales and cost evidence before recommending financial decisions.',
 'verify-feeds':'Resolve missing or stale authorized sources before expanding automation.'
} as const;
type Action=keyof typeof ACTIONS;
export type ReasoningSnapshot={catalogCount:number;freshMarketSkuCount:number;supplierCount:number;unconfirmedUnits:number;missingFeeds:number};
type Environment=Record<string,string|undefined>;
/** Configuration only; does not contact the model, reserve quota or expose secrets. */
export function reasoningReadiness(env:Environment){
 const blockers:string[]=[];
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='nest-mind-commerce-pilot'||env.NEST_MIND_ISOLATED_ONLY!=='true')blockers.push('Isolated preview required.');
 if(env.NEST_MIND_REASONING_BUDGET_CONFIRMED!=='true')blockers.push('Provider spending limit has not been confirmed.');
 if(env.NEST_MIND_REASONING_ENABLED!=='true')blockers.push('AI trial is disabled.');
 if(!env.NEST_MIND_REASONING_API_KEY)blockers.push('Dedicated preview credential is missing.');
 return {configured:blockers.length===0,blockers,model:REASONING_MODEL,...SAFE};
}
export function reasoningConfigured(env:Environment){return reasoningReadiness(env).configured}
function evidence(input:ReasoningSnapshot):ReasoningSnapshot{
 const data={catalogCount:input.catalogCount,freshMarketSkuCount:input.freshMarketSkuCount,supplierCount:input.supplierCount,unconfirmedUnits:input.unconfirmedUnits,missingFeeds:input.missingFeeds};
 if(Object.values(data).some(v=>!Number.isSafeInteger(v)||v<0||v>1_000_000_000)||data.freshMarketSkuCount>data.catalogCount)throw new RangeError('Invalid evidence counts');
 return data;
}
function candidates(data:ReasoningSnapshot):Action[]{
 const result:Action[]=[];
 if(data.unconfirmedUnits>0)result.push('verify-stock');
 // Imported supplier references do not establish qualified suppliers, even if there are zero references.
 result.push('verify-supplier');
 if(!data.catalogCount||data.freshMarketSkuCount<data.catalogCount)result.push('refresh-market');
 result.push('verify-sales');
 if(data.missingFeeds>0)result.push('verify-feeds');
 return result;
}
function rankedActions(raw:unknown,allowed:Action[]):Action[]|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==1||!Object.hasOwn(raw,'priorities'))return null;
 const list=(raw as {priorities:unknown}).priorities;
 if(!Array.isArray(list)||list.length!==allowed.length||new Set(list).size!==allowed.length||list.some(v=>typeof v!=='string'||!allowed.includes(v as Action)))return null;
 return list as Action[];
}
const plan=(items:Action[])=>items.map(id=>({id,label:ACTIONS[id]}));
export async function prioritizeEvidence(input:ReasoningSnapshot,env:Environment,transport:typeof fetch=fetch){
 const data=evidence(input),allowed=candidates(data);
 const fallback={...SAFE,status:'deterministic-only' as const,model:null,priorities:plan(allowed),evidence:data};
 if(!reasoningConfigured(env))return {...fallback,reason:'disabled-or-budget-unconfirmed' as const};
 try{
  const response=await transport('https://ai-gateway.vercel.sh/v1/chat/completions',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
   headers:{Authorization:'Bearer '+env.NEST_MIND_REASONING_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({model:REASONING_MODEL,reasoning_effort:'medium',max_completion_tokens:1024,messages:[
    {role:'system',content:'You are a small business evidence-review assistant. Rank every supplied action ID by what best reduces operational risk and unlocks verified contribution profit, customer retention, and original brand-aligned experiences. Prioritize evidence gaps that prevent safe decisions; distinguish observed counts from demand or profit. Consider downside exposure and low-capital validation before expansion. Return only JSON with one key: priorities, an array containing each allowed action ID exactly once. Do not invent actions, request tools, authorize purchases, or claim missing evidence is verified.'},
    {role:'user',content:JSON.stringify({data,allowed})}
   ]})
  });
  if(!response.ok)return {...fallback,reason:'provider-unavailable' as const};
  const reader=response.body?.getReader();
  if(!reader)return {...fallback,reason:'invalid-response' as const};
  const parts:Uint8Array[]=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return {...fallback,reason:'invalid-response' as const}}parts.push(value)}}finally{reader.releaseLock()}
  const body=JSON.parse(new TextDecoder().decode(Buffer.concat(parts)));
  const content=body?.choices?.[0]?.message?.content;
  if(typeof content!=='string'||content.length>4096||body?.choices?.[0]?.finish_reason!=='stop')return {...fallback,reason:'invalid-response' as const};
  const priorities=rankedActions(JSON.parse(content),allowed);
  if(!priorities)return {...fallback,reason:'invalid-response' as const};
  return {...SAFE,status:'ai-prioritized' as const,model:REASONING_MODEL,priorities:plan(priorities),evidence:data};
 }catch{return {...fallback,reason:'provider-unavailable' as const}}
}
