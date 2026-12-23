import test from "node:test";
import assert from "node:assert/strict";
import { evaluateStrategy, type StrategyProposal } from "../lib/meridian-strategy";
const base: StrategyProposal = { revenueCents: 10000, variableCostCents: 7500, upfrontCents: 1000, authorizedCapitalCents: 2000, evidenceVerified: true, brandFit: true, customerValue: true, riskReviewed: true };
test("profitable brand-aligned proposal remains review only", () => { const r = evaluateStrategy(base); assert.equal(r.status, "owner_review"); assert.equal(r.projectedContributionCents, 2500); assert.equal(r.executionAuthorized, false); });
test("blocks inadequate margin, capital and missing evidence", () => { for (const patch of [{variableCostCents: 8100},{authorizedCapitalCents:null},{evidenceVerified:false},{brandFit:false},{customerValue:false},{riskReviewed:false},{revenueCents:0},{variableCostCents:-1},{upfrontCents:3000}]) { const r = evaluateStrategy({...base,...patch}); assert.equal(r.status,"blocked"); assert.equal(r.executionAuthorized,false); } });
test("accepts exact margin threshold", () => assert.equal(evaluateStrategy({...base,variableCostCents:8000}).status,"owner_review"));
