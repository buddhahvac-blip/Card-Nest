import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planOperations,reviewInventory,triageCommunication,type WorkSignal} from '../lib/nest-mind-operations';
const now='2026-12-20T21:00:00.000Z';
const signal:WorkSignal={kind:'supplier-quote',subjectId:'quote_1',observedAt:now,sourceVerified:true};
test('prioritizes payment and stock exceptions and never executes',()=>{
 const plan=planOperations([signal,{...signal,kind:'inventory-conflict'},{...signal,kind:'payment-mismatch'}],{now,paused:false});
 assert.deepEqual(plan.items.map(x=>x.agent),['fulfillment','inventory','supplier']);
 assert.equal(plan.canExecute,false);assert.ok(plan.items.every(x=>!x.canExecute));
});
test('deduplicates signals, uses latest evidence and holds conflicting verification',()=>{
 const plan=planOperations([{...signal,observedAt:'2026-12-19T21:00:00.000Z'},signal,{...signal,sourceVerified:false}],{now,paused:false});
 assert.equal(plan.uniqueCount,1);assert.equal(plan.duplicateCount,2);assert.equal(plan.items[0].status,'needs-evidence');
});
test('queue cap and pause defer work without execution',()=>{
 assert.equal(planOperations([signal,{...signal,subjectId:'quote_2'}],{now,paused:false,limit:1}).deferredCount,1);
 const paused=planOperations([signal],{now,paused:true});assert.equal(paused.items.length,0);assert.equal(paused.deferredCount,1);
});
test('invalid signal and future evidence fail closed',()=>{
 assert.throws(()=>planOperations([{...signal,subjectId:'not an opaque id'}],{now,paused:false}));
 assert.throws(()=>planOperations([{...signal,observedAt:'2026-12-21T21:00:00.000Z'}],{now,paused:false}));
 assert.throws(()=>planOperations([{...signal,kind:'toString' as WorkSignal['kind']}],{now,paused:false}));
});
const stock={sku:'OP16_EN',availableUnits:3,observedAt:now,verified:true};
test('inventory requires exact SKU and reliable stock evidence',()=>{
 assert.equal(reviewInventory(stock,{...stock,availableUnits:2},now).difference,-1);
 assert.equal(reviewInventory(stock,{...stock,verified:false},now).difference,null);
 assert.equal(reviewInventory(stock,{...stock,observedAt:'2026-12-18T21:00:00.000Z'},now).status,'needs-evidence');
 assert.throws(()=>reviewInventory(stock,{...stock,sku:'OP16_JP'},now));
 assert.equal(reviewInventory(stock,stock,now).status,'matched');
});
test('communications route urgent order concerns to fulfillment and never send',()=>{
 assert.equal(triageCommunication('order-issue',true).route,'fulfillment');
 assert.equal(triageCommunication('supplier-quote',true).route,'supplier');
 assert.equal(triageCommunication('unknown',true).status,'needs-evidence');
 assert.equal(triageCommunication('customer-question',false).canSend,false);
});
