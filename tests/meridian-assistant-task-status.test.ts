import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priorityTaskPresentation} from '../lib/meridian-assistant-task-status';
const job=(status:string,intent='prioritize-alerts')=>({status,intent,created_at:'2026-12-31T00:00:00Z'});
test('queued and running approvals stay disabled with readable confirmation',()=>{
 const queued=priorityTaskPresentation([job('queued'),job('completed')],false);assert.equal(queued.disabled,true);assert.match(queued.label,/Approved · queued/);assert.match(queued.message,/15 minutes/);
 const running=priorityTaskPresentation([job('running')],false);assert.equal(running.disabled,true);assert.match(running.label,/working/);
});
test('completed and blocked tasks clearly state outcome without fake progress',()=>{
 assert.match(priorityTaskPresentation([job('completed')],false).message,/Latest plan is ready/);assert.equal(priorityTaskPresentation([job('completed')],false).disabled,false);assert.match(priorityTaskPresentation([job('blocked')],false).message,/did not finish/);
 assert.equal(priorityTaskPresentation([],false).state,'ready');assert.equal(priorityTaskPresentation([],true).state,'saving');assert.equal(priorityTaskPresentation([job('queued','review-suppliers')],false).state,'ready');
});
