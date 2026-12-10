import {isolatedCheckoutQA,stripe} from '@/lib/stripe';
import {json,rateLimit,RequestError,failure} from '@/lib/http';
import {database} from '@/lib/postgres';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;

// Isolated sandbox only. Never return account identifiers, key material, or raw Stripe errors.
export async function GET(){
 if(!isolatedCheckoutQA())return json({error:'Not found'},404);
 try{
  await rateLimit('checkout:qa-connection-check',6);
  const api=stripe(),opts={timeout:6000,maxNetworkRetries:0};
  const {rows:[pack]}=await database().query("SELECT stripe_price_id,price_cents,currency FROM packs WHERE id=$1",['paid-hatchling-v1']);
  if(!pack?.stripe_price_id)throw new RequestError('Test price configuration missing',503);
  const [account,price]=await Promise.allSettled([api.accounts.retrieve(undefined,opts),api.prices.retrieve(pack.stripe_price_id,{},opts)]);
  const code=(e:unknown)=>{const v=e as {code?:unknown};return v?.code==='resource_missing'?'resource_missing':'unavailable';};
  const matches=account.status==='fulfilled'?account.value.id==='acct_1UKSP4RttWccrLwO':null;
  const priceReady=price.status==='fulfilled'&&price.value.active&&!price.value.livemode&&price.value.unit_amount===pack.price_cents&&price.value.currency===pack.currency&&price.value.tax_behavior==='inclusive';
  return json({testOnly:true,expectedAccountMatches:matches,accountLookup:account.status==='fulfilled'?'ok':code(account.reason),priceLookup:price.status==='fulfilled'?'ok':code(price.reason),priceReady});
 }catch(e){return failure(e)}
}
