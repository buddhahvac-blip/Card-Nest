// Only locally installed, owner-approved model tags. No paid provider or fallback.
import {z} from 'zod';
export const localModelSchema=z.enum(['qwen3:4b','qwen3.5:4b']);
export type LocalModel=typeof localModelSchema._output;
export function resolveLocalModel(value:unknown):LocalModel {
 return localModelSchema.parse(value===undefined?'qwen3:4b':value);
}
type ChatMessage={role:'system'|'user';content:string};
type Fetcher=typeof fetch;
export async function askConfiguredLocalModel(model:LocalModel,messages:ChatMessage[],fetcher:Fetcher=fetch){
 const allowed=localModelSchema.parse(model);
 const response=await fetcher('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(120000),redirect:'error',body:JSON.stringify({model:allowed,messages,stream:false,think:false,options:{temperature:0.1,num_ctx:4096,num_predict:900}})});
 if(!response.ok)throw Error('Configured local model unavailable. No fallback used.');
 const body=await response.json();
 if(body.model!==allowed||body.done!==true||typeof body?.message?.content!=='string'||!body.message.content.trim())throw Error('Unexpected local model response. No fallback used.');
 return body.message.content;
}
