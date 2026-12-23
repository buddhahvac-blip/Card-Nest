// Review-only strategy evaluation. No execution or external side effects.
export type StrategyProposal = {
  revenueCents: number | null;
  variableCostCents: number | null;
  upfrontCents: number | null;
  authorizedCapitalCents: number | null;
  evidenceVerified: boolean;
  brandFit: boolean;
  customerValue: boolean;
  riskReviewed: boolean;
};
export function evaluateStrategy(p: StrategyProposal) {
  const reasons: string[] = [];
  const valid = (v: number | null): v is number => v !== null && Number.isSafeInteger(v) && v >= 0;
  const financials = valid(p.revenueCents) && p.revenueCents > 0 && valid(p.variableCostCents);
  const profit = financials ? p.revenueCents! - p.variableCostCents! : null;
  const margin = profit === null ? null : profit / p.revenueCents!;
  if (margin === null || margin < 0.2) reasons.push("Contribution margin unverified or below 20%");
  if (!valid(p.upfrontCents) || !valid(p.authorizedCapitalCents) || p.upfrontCents > p.authorizedCapitalCents) reasons.push("Capital unavailable or insufficient");
  if (p.evidenceVerified !== true) reasons.push("Evidence not verified");
  if (p.brandFit !== true) reasons.push("Brand fit not established");
  if (p.customerValue !== true) reasons.push("Customer value not established");
  if (p.riskReviewed !== true) reasons.push("Risk review required");
  return { projectedContributionCents: profit, projectedMargin: margin, status: reasons.length ? "blocked" : "owner_review", reasons, executionAuthorized: false as const };
}
