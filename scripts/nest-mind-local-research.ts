/** Run on the owner's laptop only, with LM Studio bound to loopback port 1234. No network-exposed local model. */
import {localPublicAgent} from '../lib/nest-mind-local-public-agent';
const local='http://127.0.0.1:1234/v1';
async function main(){
 const question=process.argv.slice(2).join(' ').trim();if(!question)throw Error('Provide a short, public-topic question; no personal information.');
 const headers:Record<string,string>={'Content-Type':'application/json'};
 if(process.env.NEST_MIND_LOCAL_MODEL_TOKEN)headers.Authorization='Bearer '+process.env.NEST_MIND_LOCAL_MODEL_TOKEN;
 const modelReply=await fetch(local+'/models',{headers,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!modelReply.ok)throw Error('Start the local LM Studio server first.');
 const models=await modelReply.json() as {data?:{id?:unknown}[]};
 const model=process.env.NEST_MIND_LOCAL_MODEL_ID??models.data?.find(m=>typeof m.id==='string')?.id;
 if(typeof model!=='string'||!model)throw Error('Load a local chat model and set NEST_MIND_LOCAL_MODEL_ID if needed.');
 const result=await localPublicAgent(question,async messages=>{
  const response=await fetch(local+'/chat/completions',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(120000),body:JSON.stringify({model,messages,temperature:0,max_tokens:1024,stream:false})});
  if(!response.ok)throw Error('Local inference unavailable.');
  const data=await response.json() as {choices?:{message?:{content?:unknown}}[]};
  const content=data.choices?.[0]?.message?.content;if(typeof content!=='string'||content.length>16000)throw Error('Invalid local response.');
  return content;
 });
 console.log(JSON.stringify(result,null,2));
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Research failed');process.exitCode=1});
