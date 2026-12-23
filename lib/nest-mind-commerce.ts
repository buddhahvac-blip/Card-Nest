export const TARGET_CONTRIBUTION_MARGIN_BPS = 2000;
export const MAX_MONEY_CENTS = 100_000_000;
export const COMMERCE_AGENTS = [
  { id: 'supplier', name: 'Supplier Acquisition', purpose: 'Compare owner-provided quotes; automated sourcing remains disconnected.', state: 'manual-ready' },
  { id: 'customer', name: 'Chief Marketing Officer', purpose: 'Discover customer acquisition channels, evaluate campaign economics and prepare growth experiments; live research remains disconnected.', state: 'foundation-ready' },
  { id: 'profitability', name: 'Profitability', purpose: 'Review real owner-entered deal economics.', state: 'manual-ready' },
  { id: 'competitor', name: 'Competitive Intelligence', purpose: 'Review exact-SKU national price references in the isolated pilot; Hawaii resale and competitor feeds require evidence.', state: 'foundation-ready' },
  { id: 'fulfillment', name: 'Order & Fulfillment', purpose: 'Reconcile order and shipment exceptions.', state: 'planned' },
  { id: 'retention', name: 'Customer Retention', purpose: 'Identify repeat-sale opportunities and draft follow-ups.', state: 'planned' },
  { id: 'inventory', name: 'Inventory & Catalog', purpose: 'Prepare owner-entered physical product drafts with pricing and photo checks; compare stock evidence. No live catalog writes.', state: 'foundation-ready' },
  { id: 'communications', name: 'Communications', purpose: 'Route classified supplier and customer messages for review; mailbox and sending remain disconnected.', state: 'foundation-ready' },
] as const;

export const COST_FIELDS = ['productCostCents','inboundFreightCents','outboundFulfillmentCents','feesCents','acquisitionCostCents','otherVariableCostCents'] as const;
export type CostField = typeof COST_FIELDS[number];
export type CommerceQuote = Record<CostField, number> & {
  revenueCents: number;
  costsConfirmed: boolean;
};
export type QuoteReview = {
  disposition: 'needs-evidence' | 'below-target' | 'owner-review';
  totalCostCents: number;
  contributionCents: number;
  marginBps: number;
  targetMarginBps: number;
  meetsTarget: boolean;
  canExecute: false;
};

/** Exact integer arithmetic; revenue excludes pass-through tax. No money-moving code. */
export function reviewCommerceQuote(input: CommerceQuote): QuoteReview {
  for (const field of ['revenueCents', ...COST_FIELDS] as const) {
    const amount = input[field];
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > MAX_MONEY_CENTS) {
      throw new RangeError('Money must be a bounded nonnegative integer number of cents.');
    }
  }
  if (input.revenueCents === 0) throw new RangeError('Revenue must be greater than zero.');
  const totalCostCents = COST_FIELDS.reduce((sum, field) => sum + input[field], 0);
  const contributionCents = input.revenueCents - totalCostCents;
  const marginBps = Math.floor(contributionCents * 10_000 / input.revenueCents);
  const meetsTarget = contributionCents * 10_000 >= input.revenueCents * TARGET_CONTRIBUTION_MARGIN_BPS;
  const disposition = input.costsConfirmed !== true ? 'needs-evidence' : meetsTarget ? 'owner-review' : 'below-target';
  return { disposition, totalCostCents, contributionCents, marginBps, targetMarginBps: TARGET_CONTRIBUTION_MARGIN_BPS, meetsTarget, canExecute: false };
}

/** Deny by default. These permissions describe the pilot, not automatic execution. */
export function pilotPermission(action: string): 'analysis-only' | 'blocked' {
  return ['review-quote','research-public-data','draft-internal-recommendation'].includes(action) ? 'analysis-only' : 'blocked';
}
