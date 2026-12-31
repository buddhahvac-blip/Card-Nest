import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planPriority} from '../lib/meridian-assistant-plan';
import {priorityBreakdown,taskBreakdown} from '../lib/meridian-assistant-breakdown';
const e={capturedAt:'2026-12-31T00:00:00Z',selectedAlert:null,supplierPrograms:[],unreviewedAlerts:[{kind:'business-review',category:'supplier',priority:'review',count:3},{kind:'business-review',category:'finance',priority:'review',count:1},{kind:'business-review',category:'inventory',priority:'review',count:1}]};
test('breakdown grounds each grouped category in recorded counts and explicit unknowns',()=>{
 const p=planPriority(e),d=priorityBreakdown(p[0],e.capturedAt);assert.match(d.evidence.join(' '),/3 recorded unread alerts/);assert.match(d.evidence.join(' '),/2026-12-31/);assert.match(d.limits.join(' '),/not a live offer/);assert.match(d.missing.join(' '),/delivered cost/);assert.match(d.cannot,/contact a company/);assert.match(priorityBreakdown(p[2],e.capturedAt).why,/Dropshipping/);
});
test('completed task breakdown rejects malformed evidence and separates current supplier data from historical snapshot',()=>{
 assert.equal(taskBreakdown('review-suppliers',{customerEmail:'example@example.invalid'}),null);
 const s=taskBreakdown('review-suppliers',e)!;assert.match(s.evidence.join(' '),/No supplier program evidence was supplied/);assert.match(s.limits.join(' '),/newer than this/);
 const d=taskBreakdown('draft-next-steps',e)!;assert.match(d.limits.join(' '),/suggestion, not independently verified facts/);
});
