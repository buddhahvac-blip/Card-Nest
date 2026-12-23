import type {ActivityQuery} from './nest-mind-activity';

// A single read-only snapshot. Business evidence belongs to this isolated
// single-business pilot; execution receipts are scoped to the signed-in owner.
export const OPERATIONAL_READINESS_SQL=`WITH scope AS (
 SELECT $1::text AS owner_id,$2::timestamptz AS reviewed_at
), ai AS (
 SELECT count(*) FILTER (WHERE outcome='ai-prioritized' AND finished_at <= (SELECT reviewed_at FROM scope))::int AS successes,
 count(*) FILTER (WHERE outcome='deterministic-only' AND finished_at <= (SELECT reviewed_at FROM scope))::int AS fallbacks,
 count(*) FILTER (WHERE outcome='failed' AND finished_at <= (SELECT reviewed_at FROM scope))::int AS failures,
 count(*) FILTER (WHERE outcome='reserved')::int AS unresolved,
 max(finished_at) FILTER (WHERE outcome='ai-prioritized' AND finished_at <= (SELECT reviewed_at FROM scope)) AS last_success
 FROM nest_mind_pilot.reasoning_attempts WHERE owner_id=(SELECT owner_id FROM scope) AND started_at <= (SELECT reviewed_at FROM scope)
), jobs AS (
 SELECT count(*) FILTER (WHERE status='completed' AND completed_at <= (SELECT reviewed_at FROM scope))::int AS completed
 FROM nest_mind_pilot.execution_jobs WHERE owner_id=(SELECT owner_id FROM scope)
), supplier AS (
 SELECT count(*)::int AS records,count(*) FILTER(WHERE shipping_cost_cents IS NULL)::int AS missing_freight
 FROM nest_mind_pilot.supplier_opportunities
), deals AS (
 SELECT count(*)::int AS records,count(*) FILTER(WHERE identity_verified AND quote_verified AND resale_verified AND costs_confirmed
 AND observed_at BETWEEN (SELECT reviewed_at FROM scope)-interval '24 hours' AND (SELECT reviewed_at FROM scope))::int AS current
 FROM nest_mind_pilot.verified_deal_inputs
), marketing AS (
 SELECT count(*)::int AS records,count(*) FILTER(WHERE evidence_verified AND costs_confirmed
 AND observed_at BETWEEN (SELECT reviewed_at FROM scope)-interval '24 hours' AND (SELECT reviewed_at FROM scope))::int AS current
 FROM nest_mind_pilot.marketing_scenarios
), leads AS (
 SELECT count(*)::int AS records,count(*) FILTER(WHERE source_verified AND contact_permitted AND relevant
 AND observed_at BETWEEN (SELECT reviewed_at FROM scope)-interval '24 hours' AND (SELECT reviewed_at FROM scope))::int AS current
 FROM nest_mind_pilot.customer_lead_evidence
), feeds AS (
 SELECT count(*)::int AS total,count(*) FILTER(WHERE status='observed' AND source_as_of BETWEEN (SELECT reviewed_at FROM scope)-interval '24 hours' AND (SELECT reviewed_at FROM scope))::int AS current
 FROM nest_mind_pilot.feed_status
)
SELECT ai.successes,ai.fallbacks,ai.failures,ai.unresolved,ai.last_success,jobs.completed,
 supplier.records AS suppliers,supplier.missing_freight,
 deals.records AS deal_records,deals.current AS current_deals,
 marketing.records AS marketing_records,marketing.current AS current_marketing,
 leads.records AS lead_records,leads.current AS current_leads,
 feeds.total AS feeds,feeds.current AS current_feeds,
 COALESCE((SELECT policy_verified AND available_cents>0 FROM nest_mind_pilot.commerce_capital_policy WHERE singleton=true),false) AS commerce_budget,
 COALESCE((SELECT verified AND available_cents>0 FROM nest_mind_pilot.marketing_capital_policy WHERE singleton=true),false) AS marketing_budget,
 (SELECT COALESCE(sum(proposed_units),0)::int FROM nest_mind_pilot.planned_allocations WHERE custody_status='unconfirmed') AS unconfirmed_units
FROM ai CROSS JOIN jobs CROSS JOIN supplier CROSS JOIN deals CROSS JOIN marketing CROSS JOIN leads CROSS JOIN feeds`;

const count=(x:unknown)=>{if(typeof x!=='number'||!Number.isSafeInteger(x)||x<0)throw new Error('Invalid readiness count');return x};
const bool=(x:unknown)=>{if(typeof x!=='boolean')throw new Error('Invalid readiness policy');return x};
const subset=(current:unknown,total:unknown)=>{const value=count(current),all=count(total);if(value>all)throw new Error('Invalid readiness subset');return {current:value,total:all}};
export function readOperationalSnapshot(row:Record<string,unknown>,reviewedAt:string){
 const now=Date.parse(reviewedAt);
 if(!Number.isFinite(now))throw new Error('Invalid snapshot date');
 const successes=count(row.successes);
 const lastSuccess=row.last_success===null?null:new Date(String(row.last_success)).toISOString();
 if((successes>0)!==(lastSuccess!==null)||(lastSuccess&&Date.parse(lastSuccess)>now))throw new Error('Invalid execution receipt');
 return {
  reviewedAt:new Date(now).toISOString(),
  execution:{successes,fallbacks:count(row.fallbacks),failures:count(row.failures),unresolved:count(row.unresolved),lastSuccess,completedJobs:count(row.completed)},
  procurement:{records:count(row.suppliers),missingFreight:subset(row.missing_freight,row.suppliers).current,deals:subset(row.current_deals,row.deal_records),budgetConfigured:bool(row.commerce_budget)},
  marketing:{scenarios:subset(row.current_marketing,row.marketing_records),budgetConfigured:bool(row.marketing_budget)},
  customers:subset(row.current_leads,row.lead_records),
  feeds:subset(row.current_feeds,row.feeds),unconfirmedUnits:count(row.unconfirmed_units),
  canSpend:false as const,canSend:false as const,canExecute:false as const
 };
}
export type OperationalSnapshot=ReturnType<typeof readOperationalSnapshot>;
export async function operationalReadiness(query:ActivityQuery,ownerId:string,reviewedAt:string):Promise<OperationalSnapshot>{
 if(!ownerId||!Number.isFinite(Date.parse(reviewedAt)))throw new RangeError('Missing readiness scope');
 const {rows}=await query(OPERATIONAL_READINESS_SQL,[ownerId,reviewedAt]);
 if(rows.length!==1)throw new Error('Readiness snapshot unavailable');
 return readOperationalSnapshot(rows[0],reviewedAt);
}
