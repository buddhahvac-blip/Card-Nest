import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveLocalModel,askConfiguredLocalModel} from '../lib/meridian-local-model';
test('existing Qwen3 default and selected local Qwen3.5 only',()=>{
 assert.equal(resolveLocalModel(undefined),'qwen3:4b');
 assert.equal(resolveLocalModel('qwen3.5:4b'),'qwen3.5:4b');
 for(const bad of ['',null,'qwen3.5:latest','qwen3.5:cloud','openai','https://example.invalid','qwen3.5:9b'])assert.throws(()=>resolveLocalModel(bad));
});
test('fixed local endpoint, exact selected model and no network fallback',async()=>{
 let calls=0;
 const fake:typeof fetch=async (input,init)=>{
  calls++;assert.equal(input,'http://127.0.0.1:11434/api/chat');assert.equal(init?.redirect,'error');
  assert.equal(JSON.parse(String(init?.body)).model,'qwen3.5:4b');
  return Response.json({model:'qwen3.5:4b',done:true,message:{content:'synthetic'}});
 };
 assert.equal(await askConfiguredLocalModel('qwen3.5:4b',[{role:'user',content:'fake'}],fake),'synthetic');
 assert.equal(calls,1);
 const mismatch:typeof fetch=async()=>{calls++;return Response.json({model:'other',done:true,message:{content:'fake'}})};
 await assert.rejects(askConfiguredLocalModel('qwen3:4b',[],mismatch),/No fallback/);
 const failure:typeof fetch=async()=>{calls++;return new Response(null,{status:404})};
 await assert.rejects(askConfiguredLocalModel('qwen3:4b',[],failure),/No fallback/);
 assert.equal(calls,3);
});
