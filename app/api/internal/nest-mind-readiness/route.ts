import { timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + (secret ?? ''));
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) return Response.json({status:'unauthorized'}, {status:401});
  const connectionString = process.env.NEST_MIND_ACTIVITY_DATABASE_URL;
  const host = process.env.NEST_MIND_ACTIVITY_EXPECTED_HOST;
  if (process.env.NEST_MIND_ACTIVITY_ENABLED !== 'true' || !connectionString || !host) return Response.json({status:'disabled'}, {status:503});
  let pool: Pool | undefined;
  try {
    if (new URL(connectionString).hostname !== host) return Response.json({status:'host-mismatch'}, {status:503});
    pool = new Pool({connectionString, max:1, connectionTimeoutMillis:5000, statement_timeout:5000});
    const result = await pool.query("SELECT (SELECT count(*)::int FROM nest_mind_pilot.catalog_reference) AS catalog_count, (SELECT count(*)::int FROM nest_mind_pilot.market_observations WHERE observed_at >= now() - interval '24 hours') AS fresh_market_count, (SELECT count(*)::int FROM nest_mind_pilot.tasks) AS task_count, (SELECT count(*)::int FROM nest_mind_pilot.supplier_opportunities) AS supplier_evidence_count, (SELECT COALESCE(sum(proposed_units),0)::int FROM nest_mind_pilot.planned_allocations WHERE custody_status='unconfirmed') AS planned_units_unconfirmed, (SELECT count(*)::int FROM nest_mind_pilot.feed_status WHERE status <> 'observed') AS feed_gaps");
    const counts = result.rows[0];
    return Response.json({status:'readiness-checked', ...counts, marketReady:counts.fresh_market_count>0, supplierEvidenceReady:counts.supplier_evidence_count>0, inventoryReady:false, salesReady:false, canSpend:false, canSend:false});
  } catch {
    return Response.json({status:'database-unavailable'}, {status:503});
  } finally { await pool?.end(); }
}
