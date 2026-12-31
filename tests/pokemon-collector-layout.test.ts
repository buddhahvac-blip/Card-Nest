import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import { marketPrices, marketSource, formatMarketPrice, formatMarketDate, type MarketProduct } from '../app/pokemon-collectibles/market-prices';

const page=readFileSync('app/pokemon-collectibles/page.tsx','utf8');
const catalog=JSON.parse(page.split('const catalog = ')[1].split(';\nconst extraPhotos:')[0]) as {title:string;items:{sku:string;name:string;price:number|null;format:string}[]}[];
const extraPhotos=JSON.parse(page.split('const extraPhotos: Record<string,string> = ')[1].split(';\nconst productOptions')[0]) as Record<string,string>;
const items=catalog.flatMap(group=>group.items);
function assertWebp(asset:Buffer){assert.equal(asset.toString('ascii',0,4),'RIFF');assert.equal(asset.toString('ascii',8,12),'WEBP');}
test('Pokémon customer catalog lists all 62 unique products with actual packaging references',()=>{
 assert.equal(items.length,62);assert.equal(new Set(items.map(p=>p.sku)).size,62);
 assert.deepEqual(catalog.map(g=>g.items.length),[14,6,9,6,13,12,2]);
 const coverRefs=[...new Set([...page.matchAll(/retailPhoto\('([A-Z0-9-]+)'\)/g)].map(x=>x[1]))].sort();
 assert.deepEqual(coverRefs,['E02','E08','E27']);
 for(const p of items){assert.ok(p.name&&p.format);if(p.sku.startsWith('NR-'))assert.equal(p.price,null);else assert.ok(typeof p.price==='number'&&Number.isFinite(p.price)&&p.price>0);
  const image=extraPhotos[p.sku];if(image){assert.ok(image.startsWith('data:image/webp;base64,'));assertWebp(Buffer.from(image.split(',')[1],'base64'));}else assertWebp(readFileSync('public/retail-partners/products/'+p.sku+'.webp'));
 }
 for(const sku of coverRefs)assertWebp(readFileSync('public/retail-partners/products/'+sku+'.webp'));
 const archiveFiles=[...page.matchAll(/file:'([a-z0-9-]+)'/g)].map(x=>x[1]).sort();
 assert.equal(archiveFiles.length,10);
 assert.deepEqual(readdirSync('public/collector/products').filter(x=>x.endsWith('.webp')).sort(),archiveFiles.map(x=>x+'.webp').sort());
 for(const file of archiveFiles)assertWebp(readFileSync('public/collector/products/'+file+'.webp'));
 assert.doesNotMatch(page,/\/collector\/ai\//);
 assert.match(page,/Confirm availability/);assert.match(page,/not live inventory/);assert.match(page,/not photographs of the exact inventory/);
 assert.match(page,/Checkout is not yet enabled/);assert.match(page,/11\+ items qualify/);
});
test('Pokémon cover-art hero, mobile grid and product-specific quote and tracking links are present',()=>{
 const css=readFileSync('app/pokemon-collectibles/pokemon-collectibles.css','utf8');
 const request=readFileSync('app/pokemon-collectibles/order-request.tsx','utf8');
 assert.match(page,/className="nr-poke-cover" aria-hidden="true"/);
 assert.match(css,/@media\(max-width:740px\)[\s\S]*?\.nr-poke-products,\.nr-poke-archive\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(page,/<ShopTracking\/>/);
 assert.match(page,/<OrderRequest catalogOptions=\{productOptions\}\/>/);
 assert.match(page,/data-shop-inquiry=\{option\} data-shop-select=\{option\} href="#request-order"/);
 assert.match(request,/productOptions.includes\(selected\)/);assert.match(request,/max=\{99\}/);
 assert.match(request,/fetch\('\/api\/shop\/inquiry'/);assert.match(request,/requestId:pending.current.id/);assert.match(request,/nestrune:collector-order-request/);
});
test('all 14 previously published ETB market references remain separate from retail prices and quotes',()=>{
 const titles=Object.keys(marketPrices) as MarketProduct[];
 assert.equal(titles.length,14);assert.equal(new Set(Object.values(marketPrices).map(x=>x.productId)).size,14);
 for(const name of titles){const price=marketPrices[name];assert.ok(Number.isFinite(price.usd)&&price.usd>0);assert.match(price.asOf,/^\d{4}-\d{2}-\d{2}$/);assert.ok(!Number.isNaN(Date.parse(price.asOf)));assert.equal(marketSource(name),'https://ccgindex.com/item/'+price.productId);assert.match(formatMarketPrice(name),/^\$[\d,]+\.\d{2}$/);assert.match(formatMarketDate(name),/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);}
 assert.match(page,/customerMarketReference\(p\)/);
 assert.match(page,/DATED MARKET REFERENCE/);
 assert.match(page,/<MarketPrice product=\{p.title\}\/>/);
 assert.match(page,/Reference only · quote required/);assert.match(page,/not live quotes or guaranteed selling prices/);assert.match(page,/Hawaiʻi pricing, availability, taxes and shipping may differ/);
 assert.equal(marketPrices['Evolving Skies'].productId,242443);assert.equal(marketPrices['Temporal Forces'].variant,'Walking Wake');assert.equal(marketPrices['Paradox Rift'].variant,'Roaring Moon');
});

test('owner-approved single booster prices apply only to the specified customer SKUs',()=>{
 const price=(sku:string)=>items.find(p=>p.sku===sku)?.price;
 assert.equal(price('E36'),8);assert.equal(price('E22'),7);assert.equal(price('E21'),8);
 assert.equal(price('E17'),55);assert.equal(price('E19'),60);
});
