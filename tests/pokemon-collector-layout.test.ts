import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

test('Pokémon collector shop uses local genuine packaging references and retains all 14 listed products',()=>{
 const page=readFileSync('app/pokemon-collectibles/page.tsx','utf8');
 const skuRefs=[...new Set([...page.matchAll(/retailPhoto\('([A-Z0-9-]+)'\)/g)].map(x=>x[1]))];
 assert.deepEqual(skuRefs.sort(),['E02','E04','E07','E08','E13','E14','E27']);
 const archiveFiles=[...page.matchAll(/file:'([a-z0-9-]+)'/g)].map(x=>x[1]).sort();
 assert.equal(archiveFiles.length,10);
 assert.deepEqual(readdirSync('public/collector/products').filter(x=>x.endsWith('.webp')).sort(),archiveFiles.map(x=>x+'.webp').sort());
 for(const path of [...skuRefs.map(x=>'public/retail-partners/products/'+x+'.webp'),...archiveFiles.map(x=>'public/collector/products/'+x+'.webp')]){
  const asset=readFileSync(path);
  assert.equal(asset.toString('ascii',0,4),'RIFF');
  assert.equal(asset.toString('ascii',8,12),'WEBP');
 }
 assert.doesNotMatch(page,/\/collector\/ai\//);
 assert.match(page,/stock:1,image:retailPhoto\('E07'\)/);
 assert.match(page,/stock:0,image:retailPhoto\('E13'\)/);
 assert.match(page,/stock:0,image:retailPhoto\('E14'\)/);
 assert.match(page,/<StockBadge stock=\{2\}/);
 assert.match(page,/November 2, 2026/);
 assert.match(page,/not photographs of the exact inventory/);
});
test('Pokémon cover-art hero, mobile grid and existing quote and tracking links are present',()=>{
 const page=readFileSync('app/pokemon-collectibles/page.tsx','utf8');
 const css=readFileSync('app/pokemon-collectibles/pokemon-collectibles.css','utf8');
 const request=readFileSync('app/pokemon-collectibles/order-request.tsx','utf8');
 assert.match(page,/className="nr-poke-cover" aria-hidden="true"/);
 assert.match(css,/@media\(max-width:740px\)[\s\S]*?\.nr-poke-products,\.nr-poke-archive\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(page,/<ShopTracking\/>/);
 assert.match(page,/<OrderRequest\/>/);
 assert.match(page,/data-shop-inquiry="30th Anniversary ETB" data-shop-select="30th Anniversary ETB" href="#request-order"/);
 assert.match(page,/data-shop-inquiry=\{p.title\} data-shop-select=\{p.title\} href="#request-order"/);
 assert.match(request,/fetch\('\/api\/support'/);
 assert.match(request,/nestrune:collector-order-request/);
});

import { marketPrices, marketSource, formatMarketPrice, formatMarketDate, type MarketProduct } from '../app/pokemon-collectibles/market-prices';

test('every listed ETB has a dated market snapshot, exact source and distinct quote action',()=>{
 const page=readFileSync('app/pokemon-collectibles/page.tsx','utf8');
 const titles=['30th Anniversary',...[...page.matchAll(/title:'([^']+)',(?:stock|file):/g)].map(m=>m[1])];
 assert.equal(titles.length,14);
 assert.deepEqual(Object.keys(marketPrices).sort(),titles.sort());
 assert.equal(new Set(Object.values(marketPrices).map(x=>x.productId)).size,14);
 for(const name of titles as MarketProduct[]){
  const price=marketPrices[name];
  assert.ok(Number.isFinite(price.usd)&&price.usd>0);
  assert.match(price.asOf,/^\d{4}-\d{2}-\d{2}$/);
  assert.ok(!Number.isNaN(Date.parse(price.asOf)));
  assert.equal(marketSource(name),'https://ccgindex.com/item/'+price.productId);
  assert.match(formatMarketPrice(name),/^\$[\d,]+\.\d{2}$/);
  assert.match(formatMarketDate(name),/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
 }
 assert.match(page,/<MarketPrice product="30th Anniversary" featured\/>/);
 assert.equal((page.match(/<MarketPrice product=\{p.title\}\/>/g)||[]).length,2);
 assert.match(page,/Reference only · quote required/);
 assert.match(page,/not live quotes or guaranteed selling prices/);
 assert.match(page,/Hawaiʻi pricing, availability, taxes and shipping may differ/);
 assert.equal(marketPrices['Evolving Skies'].productId,242443);
 assert.equal(marketPrices['Temporal Forces'].variant,'Walking Wake');
 assert.equal(marketPrices['Paradox Rift'].variant,'Roaring Moon');
});
