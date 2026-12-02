import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import PartnerOrder from '../app/retail-partners/partner-order';
import {retailCatalog} from '../lib/retail-catalog';
import {retailProductPhotos} from '../lib/retail-product-photos';
import {makeRetailQuote,saveRetailQuote,createRetailQuoteStore,RetailQuoteError,type RetailQuoteInput,type RetailQuoteSaved} from '../lib/retail-order';

function example():RetailQuoteInput{
 return {requestId:crypto.randomUUID(),name:'Test Buyer',business:'Test Shop',email:'ORDER@example.invalid',notes:'Local pickup',items:[{sku:'E02',quantity:2},{sku:'E01',quantity:1}]};
}
test('catalog has distinct SKUs for both games and correct server-side estimate arithmetic',()=>{
 assert.equal(retailCatalog.length,73);
 assert.equal(new Set(retailCatalog.map(p=>p.sku)).size,73);
 assert.equal(retailCatalog.filter(p=>p.game==='Pokémon').length,45);
 assert.equal(retailCatalog.filter(p=>p.game==='One Piece').length,28);
 const result=makeRetailQuote(example());
 assert.match(result.message,/E02 · 30th Celebration · English · 6-pack Booster Bundle · x2 · \$65\.00\/unit/);
 assert.match(result.message,/E01 · Prismatic Evolutions .*QUOTE/);
 assert.match(result.message,/Estimated subtotal: \$130\.00 plus 1 quote-only SKU/);
 assert.equal(result.email,'order@example.invalid');
});
test('invalid SKU, duplicate SKU, empty order or quantity outside 1–99 is rejected',()=>{
 for(const items of [[],[{sku:'invalid',quantity:1}],[{sku:'E02',quantity:0}],[{sku:'E02',quantity:100}],[{sku:'E02',quantity:1.5}],[{sku:'E02',quantity:1},{sku:'E02',quantity:2}]]){
  assert.throws(()=>makeRetailQuote({...example(),items}),RetailQuoteError);
 }
});
test('request saved durably even when email fails; retry returns same receipt without duplicate or second notification',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec('CREATE SCHEMA cardnest_v1');
  await pg.exec(readFileSync('drizzle/0003_support_tickets.sql','utf8'));
  await pg.exec('SET search_path=cardnest_v1,public');
  const store=createRetailQuoteStore((sql,params)=>pg.query<RetailQuoteSaved>(sql,params));
  const order=example();
  let sends=0,alerts=0;
  const notify=async()=>{sends++;throw new Error('simulated mail outage')};
  const first=await saveRetailQuote(order,store,notify,()=>{alerts++});
  const second=await saveRetailQuote({...order,items:[...order.items].reverse()},store,notify,()=>{alerts++});
  assert.deepEqual(second,first);
  assert.match(first.code,/^CN-\d{6}$/);
  assert.equal(sends,1);assert.equal(alerts,1);
  const rows=await pg.query<{n:number}>('SELECT count(*)::int AS n FROM support_tickets');
  assert.equal(rows.rows[0].n,1);
  await assert.rejects(saveRetailQuote({...order,notes:'Different order'},store,notify),{status:409});
  const newOrder={...order,requestId:crypto.randomUUID()};
  const third=await saveRetailQuote(newOrder,store,async()=>{sends++});
  assert.notEqual(first.code,third.code);
  assert.equal(sends,2);
 }finally{await pg.close()}
});
test('a database failure must not send email or return false success',async()=>{
 let sent=false;
 await assert.rejects(saveRetailQuote(example(),async()=>{throw new Error('database unavailable')},async()=>{sent=true}),/database unavailable/);
 assert.equal(sent,false);
});

test('all 73 retail cards render SKU-matched local packaging references',()=>{
 const html=renderToStaticMarkup(createElement(PartnerOrder));
 assert.equal((html.match(/<article/g)||[]).length,73);
 assert.equal((html.match(/<img /g)||[]).length,73);
 assert.deepEqual(Object.keys(retailProductPhotos).sort(),retailCatalog.map(p=>p.sku).sort());
 for(const p of retailCatalog){
  const src=retailProductPhotos[p.sku];
  assert.equal(src,`/retail-partners/products/${p.sku}.webp`);
  assert.ok(html.includes(`src="${src}"`));
  const asset=readFileSync('public'+src);
  assert.equal(asset.toString('ascii',0,4),'RIFF');
  assert.equal(asset.toString('ascii',8,12),'WEBP');
 }
 assert.equal((html.match(/loading="lazy"/g)||[]).length,73);
 assert.match(html,/Photos show reference packaging/);
 assert.match(html,/Submit dealer order request/);
});

test('retail mobile-friendly catalog exposes labeled filter and quantity controls',()=>{
 const html=renderToStaticMarkup(createElement(PartnerOrder));
 assert.match(html,/class="nr-retail-grid"/);
 assert.match(html,/aria-label="Filter by game"/);
 assert.match(html,/aria-label="Increase quantity E02"/);
 assert.match(html,/aria-label="Decrease quantity E02" disabled/);
 assert.match(html,/aria-label="Quantity E02"[^>]*type="number"/);
 assert.match(html,/id="partner-order"/);
 const css=readFileSync('app/retail-partners/retail-partners.css','utf8');
 assert.match(css,/@media\(max-width:740px\)[\s\S]*?\.nr-retail-grid\s*\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
