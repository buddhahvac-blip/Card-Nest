import test from 'node:test';
import assert from 'node:assert/strict';
import {isReviewPaused,loadReviewTasks,saveReviewTask,setReviewPaused} from '../lib/nest-mind-task-store';
import type {ActivityQuery} from '../lib/nest-mind-activity';
const now='2026-12-20T12:00:00.000Z';
function mock(rows:Record<string,unknown>[]=[]){
 const calls:{sql:string;params:unknown[]}[]=[];
 const query=(async(sql:string,params:unknown[]=[])=>{calls.push({sql,params});return {rows};}) as ActivityQuery;
 return {query,calls};
}
test('missing pause record fails closed',async()=>{const {query}=mock();assert.equal(await isReviewPaused(query,'owner-a'),true)});
test('explicit resume is recognized',async()=>{const {query}=mock([{paused:false}]);assert.equal(await isReviewPaused(query,'owner-a'),false)});
test('pause writes are owner scoped',async()=>{const {query,calls}=mock();await setReviewPaused(query,'owner-a',true);assert.deepEqual(calls[0].params,['owner-a',true])});
test('queue reads are owner scoped',async()=>{const {query,calls}=mock();await loadReviewTasks(query,'owner-a');assert.deepEqual(calls[0].params,['owner-a']);assert.match(calls[0].sql,/WHERE owner_id=\$1/)});
test('unverified evidence is held and never executed',async()=>{const {query,calls}=mock([{task_id:'1'}]);const result=await saveReviewTask(query,'owner-a',{kind:'margin-review',subjectId:'SKU_1',observedAt:now,sourceVerified:false},now);assert.equal(result.saved,true);assert.equal(result.canExecute,false);assert.equal(calls[0].params[5],'needs-evidence')});
test('verified evidence remains owner review',async()=>{const {query,calls}=mock([{task_id:'1'}]);await saveReviewTask(query,'owner-a',{kind:'margin-review',subjectId:'SKU_1',observedAt:now,sourceVerified:true},now);assert.equal(calls[0].params[5],'owner-review')});
