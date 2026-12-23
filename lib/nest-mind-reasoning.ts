/** Preview-only bounded AI prioritization. Models never receive credentials, raw business
 * records or instructions from external content; their output cannot authorize actions. */
import {reasoningTask,rankedActions,plan,type ReasoningSnapshot} from './nest-mind-reasoning-contract';
export type {ReasoningSnapshot} from './nest-mind-reasoning-contract';
export const REASONING_MODEL='openai/gpt-5-mini';
const SAFE={canSpend:false as const,canSend:false as const,canExecute:false as const};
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
export async function prioritizeEvidence(input:ReasoningSnapshot,env:Environment,transport:typeof fetch=fetch){
 const {data,allowed,messages}=reasoningTask(input);
 const fallback={...SAFE,status:'deterministic-only' as const,model:null,priorities:plan(allowed),evidence:data};
 if(!reasoningConfigured(env))return {...fallback,reason:'disabled-or-budget-unconfirmed' as const};
 try{
  const response=await transport('https://ai-gateway.vercel.sh/v1/chat/completions',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
   headers:{Authorization:'Bearer '+env.NEST_MIND_REASONING_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({model:REASONING_MODEL,reasoning_effort:'medium',max_completion_tokens:1024,messages})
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
