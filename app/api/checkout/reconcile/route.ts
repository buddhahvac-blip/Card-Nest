import {currentUser} from '@/lib/auth/server';
import {database} from '@/lib/postgres';
import {fulfillSession} from '@/lib/commerce';
import {paidPackById} from '@/lib/paid-guardian-packs';
import {stripe,stripeEventMatchesConfiguredMode} from '@/lib/stripe';
import {strictBody,json,failure,RequestError,rateLimit} from '@/lib/http';
import {z} from 'zod';

export const runtime='nodejs';
export const maxDuration=30;
const schema=z.strictObject({orderId:z.string().uuid()});
const options={timeout:8000,maxNetworkRetries:0};

// Authenticated recovery if a valid Stripe payment has not reached our webhook yet.
// Never trust payment details or user IDs submitted by the browser.
export async function POST(req:Request){
 try{
  const u=await currentUser();
  if(!u)throw new RequestError('Sign in to verify your purchase.',401);
  const {orderId}=await strictBody(req,schema);
  await rateLimit('checkout:reconcile:'+u.userId,12);
  const {rows:[order]}=await database().query('SELECT id,pack_id,status,session_id FROM purchases WHERE id=$1 AND user_id=$2',[orderId,u.userId]);
  if(!order||!paidPackById(order.pack_id))throw new RequestError('Order not found.',404);
  if(order.status==='paid')return json({status:'paid',packId:order.pack_id});
  if(order.status!=='pending')return json({status:'review',packId:order.pack_id});
  if(!order.session_id)return json({status:'pending',packId:order.pack_id});
  const api=stripe();
  const session=await api.checkout.sessions.retrieve(order.session_id,{},options);
  if(!stripeEventMatchesConfiguredMode(session.livemode)||session.metadata?.order_id!==order.id||session.metadata?.pack_id!==order.pack_id||session.client_reference_id!==u.userId||session.mode!=='payment')throw new RequestError('Order verification requires support.',409);
  if(session.payment_status!=='paid')return json({status:session.status==='expired'?'expired':'pending',packId:order.pack_id});
  if(typeof session.payment_intent!=='string')throw new RequestError('Payment verification is incomplete.',409);
  const intent=await api.paymentIntents.retrieve(session.payment_intent,{expand:['latest_charge']},options);
  const charge=intent.latest_charge;
  if(intent.status!=='succeeded'||!charge||typeof charge==='string'||!charge.paid||charge.refunded||charge.amount_refunded>0||charge.disputed)return json({status:'review',packId:order.pack_id});
  const result=await fulfillSession('return:'+session.id,'checkout.reconciled',{id:session.id,payment_status:session.payment_status,mode:session.mode,amount_total:session.amount_total,currency:session.currency,client_reference_id:session.client_reference_id,metadata:session.metadata,payment_intent:session.payment_intent});
  return json({status:result.fulfilled?'paid':'pending',packId:order.pack_id});
 }catch(e){return failure(e)}
}
