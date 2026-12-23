import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeBusinessMemory} from '../lib/meridian-memory';
const r={ownerId:'a',id:'1',strategyId:'first-flight',verified:true,revenueCents:1000,variableCostCents:700,completedAt:'2026-12-01T00:00:00Z'};
test('memory excludes other owners, unverified, duplicate and future records',()=>{const result=summarizeBusinessMemory('a',[r,r,{...r,id:'2',ownerId:'b'},{...r,id:'3',verified:false},{...r,id:'4',completedAt:'2027-01-01T00:00:00Z'}],'2026-12-23T00:00:00Z');assert.equal(result.length,1);assert.equal(result[0].observations,1);assert.equal(result[0].averageContributionCents,300);assert.equal(result[0].confidence,'insufficient-history')});
test('losses are retained rather than filtered',()=>{const result=summarizeBusinessMemory('a',[r,{...r,id:'2',variableCostCents:1500}],'2026-12-23T00:00:00Z');assert.equal(result[0].contributionCents,-200);assert.equal(result[0].profitable,1)});
