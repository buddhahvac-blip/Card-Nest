import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {retailCatalog} from '../lib/retail-catalog';
import {marketReferences,marketSnapshotAt,marketReferencePrice,marketReferenceDate,retailMarketReference,customerMarketReference} from '../lib/public-market-references';

test('public market references include only the 26 observed exact SKU matches, no supplier evidence',()=>{
 const entries=Object.entries(marketReferences);
 assert.equal(entries.length,26);
 assert.equal(new Set(entries.map(([,r])=>r.productId)).size,26);
 assert.equal(marketSnapshotAt,'2026-12-29T20:06:10.000Z');
 for(const [sku,r] of entries){
  const skuRecord=retailCatalog.find(p=>p.sku===sku);
  assert.ok(skuRecord);
  assert.equal(retailMarketReference(skuRecord),r);
  assert.equal(retailMarketReference({...skuRecord,format:'Different variant'}),null);
  assert.equal(retailMarketReference({...skuRecord,language:'Different language'}),null);
  assert.ok(Number.isSafeInteger(r.cents)&&r.cents>0);
  assert.match(r.sourceUrl,/^https:\/\/tcgcsv\.com\/tcgplayer\/\d+\/\d+\/prices$/);
  assert.deepEqual(Object.keys(r).sort(),['cents','customerFormat','customerName','format','language','name','productId','sourceUrl']);
 }
 assert.equal(retailCatalog.filter(p=>retailMarketReference(p)!==null).length,26);
 assert.equal(retailCatalog.filter(p=>retailMarketReference(p)===null).length,47);
 assert.equal(marketReferencePrice(marketReferences.E04.cents),'$122.56');
 assert.equal(marketReferenceDate(),'Dec 29, 2026');
});
test('customer reference is exact variant only, with no fallback for unknown records',()=>{
 const text=readFileSync('app/pokemon-collectibles/page.tsx','utf8');
 const groups=JSON.parse(text.split('const catalog = ')[1].split(';\nconst extraPhotos:')[0]) as {items:{sku:string;name:string;format:string;price:number|null}[]}[];
 const items=groups.flatMap(x=>x.items);
 assert.equal(items.filter(x=>customerMarketReference(x)!==null).length,26);
 assert.equal(customerMarketReference({...items.find(x=>x.sku==='E04')!,name:'Different product'}),null);
 assert.equal(customerMarketReference({sku:'UNMAPPED',name:'Unknown',format:'Unknown'}),null);
 assert.match(text,/Reference only · quote required/);
 assert.match(text,/priceText\(p.price\)/);
 const retail=readFileSync('app/retail-partners/partner-order.tsx','utf8');
 assert.match(retail,/Reference only · not a quote/);
 assert.match(retail,/p.dealerCents\?\?0/);
});
