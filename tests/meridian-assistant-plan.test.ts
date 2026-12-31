import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatPriorityPlan,groupSuggestions,parseDraftResponse,planPriority,supplierPlan,type Evidence} from '../lib/meridian-assistant-plan';
import {validateAssistantRecommendation} from '../lib/meridian-owner-assistant-worker';
const e:Evidence={capturedAt:'2026-12-31T00:00:00Z',selectedAlert:null,supplierPrograms:[],unreviewedAlerts:[
 {kind:'business-review',category:'supplier',priority:'review',count:2},
 {kind:'business-review',category:'supplier',priority:'review',count:1},
 {kind:'business-review',category:'finance',priority:'review',count:1},
 {kind:'business-review',category:'inventory',priority:'review',count:1}
]};
test('one grouped supplier action with 3 alerts, finance next, inventory later',()=>{
 const p=planPriority(e);assert.deepEqual(p.map(x=>[x.category,x.count,x.level]),[['supplier',3,'Do first'],['finance',1,'Then'],['inventory',1,'Later']]);assert.equal(p[0].destination,'suppliers');assert.match(p[2].action,/supplier stock/);assert.equal((formatPriorityPlan(e).match(/Find a viable dropship supplier/g)||[]).length,1);
});
test('inquiry first and no routine or test noise above actionable tasks',()=>{
 const p=planPriority({...e,unreviewedAlerts:[...e.unreviewedAlerts,{kind:'customer-inquiry',category:'operations',priority:'important',count:1},{kind:'business-review',category:'test',priority:'important',count:1}]});assert.equal(p[0].category,'inquiry');assert.equal(p[0].destination,'support');assert.equal(p.some(x=>x.category==='test'),false);
});
test('one suggestion category mirrors exact distinct alert IDs without changing them',()=>{
 const rows=['a','b','c'].map(alert_id=>({alert_id,kind:'business-review' as const,category:'supplier',priority:'review',created_at:'2026-12-31',intent:'review-suppliers' as const}));const g=groupSuggestions([...rows,rows[0]]);assert.equal(g.length,1);assert.deepEqual(g[0].items.map(x=>x.alert_id),['a','b','c']);assert.equal(g[0].destination,'suppliers');
});
test('strict draft schema rejects extra fields, duplicates, status claims and freeform text',()=>{
 assert.equal(parseDraftResponse('plain text'),null);assert.equal(parseDraftResponse(JSON.stringify({actions:['Review quote','review quote']})),null);assert.equal(parseDraftResponse(JSON.stringify({actions:['Review quote'],sent:true})),null);assert.equal(parseDraftResponse(JSON.stringify({actions:['Review quoted cost']})),'• Review quoted cost');assert.equal(validateAssistantRecommendation('Mark reviewed after checking data.',e),false);
});
test('supplier readiness evidence is not a confirmed offer and stale evidence gets refreshed',()=>{
 const s=supplierPlan({...e,supplierPrograms:[{supplier:'rsc',account:'approved',direct:'confirmed',offerAccess:'manual-quote',observedAt:'2026-12-10T00:00:00Z'}]});assert.match(s,/Refresh dated evidence/);assert.doesNotMatch(s,/confirmed offer/);assert.match(supplierPlan(e),/No supplier readiness records were supplied/);
});
