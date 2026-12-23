import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evidenceTasks} from '../lib/nest-mind-evidence-tasks';
const data={reviewedAt:'2026-12-23T06:38:39.091Z',catalogCount:62,freshMarketSkuCount:4,supplierCount:8,unconfirmedUnits:73,missingFeeds:2};
test('realistic evidence snapshot creates bounded distinct tasks without certifying missing evidence',()=>{
 const tasks=evidenceTasks(data);
 assert.equal(tasks.length,5);
 assert.deepEqual(tasks.map(t=>t.kind),['inventory-conflict','supplier-quote','margin-review','market-research','acquisition-review']);
 assert.ok(tasks.every(t=>!t.sourceVerified));
 assert.deepEqual(evidenceTasks(data),tasks);
});
test('full market coverage and no stock gaps remove only relevant tasks; financial evidence remains unverified',()=>{
 const tasks=evidenceTasks({...data,freshMarketSkuCount:62,unconfirmedUnits:0,missingFeeds:0});
 assert.deepEqual(tasks.map(t=>t.kind),['supplier-quote','margin-review']);
});
test('invalid counts and timestamps fail closed',()=>{
 assert.throws(()=>evidenceTasks({...data,freshMarketSkuCount:100}),RangeError);
 assert.throws(()=>evidenceTasks({...data,reviewedAt:'bad'}),RangeError);
 assert.throws(()=>evidenceTasks({...data,unconfirmedUnits:-1}),RangeError);
});
