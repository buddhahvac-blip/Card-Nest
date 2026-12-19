import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {fulfillSession,openEntitlement,grantPreview,grantDungeonReward,type PaidSession} from '../lib/commerce';
import {drawCards} from '../lib/draw';
import Stripe from 'stripe';
import {previewCollectibleIds,previewDropVersion} from '../lib/catalog';
import {freePackStatusRequest} from '../lib/free-pack';
const pg=new PGlite();
const run:any=(fn:any)=>pg.transaction(async tx=>fn({query:async(text:string,params:any[]=[])=>{const r=await tx.query(text,params);return {rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}}}));
before(async()=>{await pg.exec(readFileSync('drizzle/0000_supreme_nekra.sql','utf8'));await pg.exec(readFileSync('drizzle/0001_fresh_valeria_richards.sql','utf8'));await pg.exec(readFileSync('drizzle/0007_release_supply_control.sql','utf8'));await pg.exec("SET search_path=cardnest_v1,public; INSERT INTO seasons VALUES('s','Test',2,'preview'); INSERT INTO cards(id,season_id,number,name,family,rarity,lore,status) VALUES('a','s',1,'A','Bloom','common','Test','preview'),('b','s',2,'B','Tide','common','Test','preview'); UPDATE cards SET art='/fixture.webp',release_status='released',is_collectible=true,is_pack_eligible=true,art_status='live'; INSERT INTO packs(id,season_id,name,count,drop_version,drops,price_cents,stripe_price_id) VALUES('test','s','Test',3,'preview-equal-v1','[{\"card\":\"a\",\"weight\":1},{\"card\":\"b\",\"weight\":1}]',299,'price_test'); INSERT INTO users(id) VALUES('u'),('other'); INSERT INTO purchases(id,user_id,pack_id,amount,currency,price_id,request_key) VALUES('order','u','test',299,'usd','price_test','request');")});
after(()=>pg.close());
const session:PaidSession={id:'cs_test_one',payment_status:'paid',mode:'payment',amount_total:299,currency:'usd',client_reference_id:'u',metadata:{order_id:'order',pack_id:'test'},payment_intent:'pi_test'};
test('unpaid session never grants a pack',async()=>{assert.equal((await fulfillSession('evt_unpaid','test',{...session,payment_status:'unpaid'},run)).fulfilled,false);assert.equal((await pg.query<any>('SELECT * FROM entitlements')).rows.length,0)});
test('wrong amount, currency, user, pack and mode do not grant',async()=>{for(const change of [{amount_total:1},{currency:'eur'},{client_reference_id:'other'},{metadata:{order_id:'order',pack_id:'wrong'}}])await assert.rejects(fulfillSession('evt_bad','test',{...session,...change},run));assert.equal((await fulfillSession('evt_mode','test',{...session,mode:'subscription'},run)).fulfilled,false);assert.equal((await pg.query<any>('SELECT * FROM entitlements')).rows.length,0)});
test('replayed and concurrent paid notifications create exactly one entitlement',async()=>{await Promise.all(Array.from({length:8},(_,i)=>fulfillSession('evt_'+i,'test',session,run)));const r=await pg.query<any>('SELECT * FROM entitlements');assert.equal(r.rows.length,1);assert.equal((await pg.query<any>("SELECT status FROM purchases WHERE id='order'")).rows[0].status,'paid')});
test('another session cannot reuse a fulfilled order',async()=>{await assert.rejects(fulfillSession('evt_other','test',{...session,id:'cs_test_different'},run))});
test('opening is owner-scoped and persists once including duplicates',async()=>{const id=(await pg.query<any>('SELECT id FROM entitlements')).rows[0].id;await assert.rejects(openEntitlement('other',id,run));const first=await openEntitlement('u',id,run);const second=await openEntitlement('u',id,run);assert.deepEqual(first.cards,second.cards);assert.equal(first.cards.length,3);assert.equal((await pg.query<any>('SELECT * FROM openings')).rows.length,1);assert.equal((await pg.query<any>('SELECT * FROM copies')).rows.length,3)});
test('free grants remain idempotent per account and pack',async()=>{assert.equal(await grantPreview('u','test',run),await grantPreview('u','test',run))});
test('dungeon reward grants are idempotent per claim but allow separate earned claims',async()=>{const claimA='11111111-1111-4111-8111-111111111111',claimB='22222222-2222-4222-8222-222222222222';const first=await grantDungeonReward('other','test',claimA,run);assert.equal(first,await grantDungeonReward('other','test',claimA,run));const second=await grantDungeonReward('other','test',claimB,run);assert.notEqual(first,second)});
test('Founding Common supply cap blocks an opening before it can exceed the ceiling',async()=>{const current=(await pg.query<any>('SELECT count(*)::int AS count FROM copies')).rows[0].count;await pg.exec(`UPDATE release_controls SET common_pull_cap=${current},enabled=true,epic_release_at=NULL WHERE id='season-1-pre-epic'; INSERT INTO users(id) VALUES('cap-user') ON CONFLICT DO NOTHING;`);const id=await grantPreview('cap-user','test',run);await assert.rejects(openEntitlement('cap-user',id,run),/Founding Common beta supply/);assert.equal((await pg.query<any>("SELECT count(*)::int AS count FROM openings WHERE user_id='cap-user'")).rows[0].count,0);await pg.exec("UPDATE release_controls SET common_pull_cap=1600 WHERE id='season-1-pre-epic'")});
test('drop configuration validates weights and deterministic boundaries',()=>{assert.deepEqual(drawCards(3,[{card:'a',weight:2},{card:'b',weight:1}],()=>2),['b','b','b']);assert.throws(()=>drawCards(1,[{card:'a',weight:0}]));assert.throws(()=>drawCards(99,[{card:'a',weight:1}]))});
test('Stripe rejects changed payloads and invalid signatures',()=>{const stripe=new Stripe('sk_test_fixture'),payload=JSON.stringify({id:'evt_fixture',object:'event'}),secret='whsec_test_fixture';const header=stripe.webhooks.generateTestHeaderString({payload,secret});assert.equal(stripe.webhooks.constructEvent(payload,header,secret).id,'evt_fixture');assert.throws(()=>stripe.webhooks.constructEvent(payload+' ',header,secret));assert.throws(()=>stripe.webhooks.constructEvent(payload,'bad',secret))});

test('a sale-enabled pack cannot be claimed through the free preview endpoint',async()=>{await pg.exec("UPDATE packs SET sale_enabled=true WHERE id='test'");await assert.rejects(grantPreview('other','test',run));await pg.exec("UPDATE packs SET sale_enabled=false WHERE id='test'")});

test('new collector free pack is saved once and status supports replay without a second award',async()=>{
 await pg.exec("INSERT INTO seasons VALUES('free-season','Free beta',369,'preview')");
 for(const [i,id] of previewCollectibleIds.entries())await pg.query("INSERT INTO cards(id,season_id,number,name,family,rarity,lore,status,art,release_status,is_collectible,is_pack_eligible,art_status) VALUES($1,'free-season',$2,$1,'Bloom','common','Test','preview','/fixture.webp','preview',true,true,'live')",[id,i+1]);
 await pg.query("INSERT INTO packs(id,season_id,name,count,drop_version,drops,price_cents,stripe_price_id) VALUES('hatchling','free-season','Hatchling',1,$1,$2,199,'price_fixture')",[previewDropVersion,JSON.stringify(previewCollectibleIds.map(card=>({card,weight:1})))]);
 const user='new-collector',id=await grantPreview(user,'hatchling',run),q=freePackStatusRequest(user);
 let rows=(await pg.query<any>(q.sql,q.params)).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].status,'unopened');assert.equal(rows[0].opening,null);
 const first=await openEntitlement(user,id,run);
 assert.equal(await grantPreview(user,'hatchling',run),id);
 const replay=await openEntitlement(user,id,run);
 assert.equal(first.id,replay.id);assert.deepEqual(first.cards,replay.cards);
 rows=(await pg.query<any>(q.sql,q.params)).rows;
 assert.equal(rows[0].status,'opened');assert.equal(rows[0].opening.id,first.id);assert.deepEqual(rows[0].opening.cards,first.cards);
 const saved=(await pg.query<any>("SELECT card FROM copies WHERE user_id=$1",[user])).rows;
 assert.deepEqual(saved.map((r:any)=>r.card),first.cards);
 const other=freePackStatusRequest('other');assert.deepEqual((await pg.query<any>(other.sql,other.params)).rows,[]);
});

import {paidGuardianPacks} from '../lib/paid-guardian-packs';
test('confirmed paid Discovery orders deliver exactly the disclosed cards once',async()=>{
 await pg.exec("INSERT INTO seasons VALUES('fixed-season','Fixed packs',369,'preview'); INSERT INTO users(id) VALUES('fixed-user')");
 for(const p of paidGuardianPacks){
  for(const id of p.cards)await pg.query("INSERT INTO cards(id,season_id,number,name,family,rarity,lore,status,art,release_status,is_collectible,is_pack_eligible,art_status) VALUES($1,'fixed-season',$2,$1,'Bloom','common','Test','preview','/fixture.webp','released',true,true,'live')",[id,Number(id.split('-').at(-1))]);
  await pg.query("INSERT INTO packs(id,season_id,name,count,drop_version,drops,price_cents,currency,stripe_price_id,sale_enabled) VALUES($1,'fixed-season',$2,$3,'fixed-discovery-v1',$4,$5,'usd','price_fixture',true)",[p.id,p.name,p.cards.length,JSON.stringify(p.cards.map(card=>({card,weight:1}))),p.priceCents]);
  const order='order-'+p.id,sessionId='cs_test_'+p.id;
  await pg.query("INSERT INTO purchases(id,user_id,pack_id,amount,currency,price_id,request_key,session_id) VALUES($1,'fixed-user',$2,$3,'usd','price_fixture',$1,$4)",[order,p.id,p.priceCents,sessionId]);
  const paid:PaidSession={id:sessionId,payment_status:'paid',mode:'payment',amount_total:p.priceCents,currency:'usd',client_reference_id:'fixed-user',metadata:{order_id:order,pack_id:p.id},payment_intent:'pi_'+p.id};
  await Promise.all([fulfillSession('evt_'+p.id,'checkout.session.completed',paid,run),fulfillSession('return:'+sessionId,'checkout.reconciled',paid,run)]);
  const {rows}=await pg.query<any>('SELECT id FROM entitlements WHERE purchase_id=$1',[order]);assert.equal(rows.length,1);
  const opened=await openEntitlement('fixed-user',rows[0].id,run),replay=await openEntitlement('fixed-user',rows[0].id,run);
  assert.deepEqual(opened.cards,[...p.cards]);assert.equal(replay.id,opened.id);
  const copies=await pg.query<any>('SELECT card FROM copies WHERE opening_id=$1 ORDER BY position',[opened.id]);assert.deepEqual(copies.rows.map(r=>r.card),[...p.cards]);
 }
});
