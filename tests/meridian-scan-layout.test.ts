import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=(f:string)=>readFileSync('app/admin/nest-mind-commerce/'+f,'utf8');
test('scan-first cards use existing facts and preserve expandable evidence and approval controls',()=>{
 const a=load('assistant-panel.tsx'),s=load('supplier-readiness-list.tsx'),o=load('owner-alerts.tsx'),p=load('problem-solver.tsx');
 assert.match(a,/priority\.reduce\(\(sum,i\)=>sum\+i\.count,0\)/);
 assert.match(a,/Action checklist[\s\S]+AssistantBreakdown/);
 assert.match(s,/Next check:[\s\S]+Full next step, evidence and requirements[\s\S]+p\.next[\s\S]+p\.evidence/);
 assert.match(o,/Next step:[\s\S]+Full alert details[\s\S]+a\.summary/);
 assert.match(p,/Full evidence, references and dates/);
 assert.match(p,/Approve and save private report/);
 assert.match(a,/submit\('prioritize-alerts',''\)/);
});
