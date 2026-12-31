import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {retailCatalog} from '../lib/retail-catalog';
import {retailProductPhotos} from '../lib/retail-product-photos';
test('One Piece expansion preserves archived inventory records while replacing the old customer display',()=>{
 const products=retailCatalog.filter(p=>p.game==='One Piece');
 assert.equal(products.length,28);assert.equal(new Set(products.map(p=>p.sku)).size,28);
 for(const p of products){const img=retailProductPhotos[p.sku];assert.ok(img&&existsSync('public'+img));}
 const page=readFileSync('app/one-piece-collectibles/page.tsx','utf8');
 assert.match(page,/<OnePieceSourcingCatalog\/>/);assert.doesNotMatch(page,/<OnePieceCatalog|IN-HAND HAWAIʻI INVENTORY|identified units|OP-ILL-KID-KILLER/);
 const archive=readFileSync('app/one-piece-collectibles/legacy-local-inventory.ts','utf8');assert.match(archive,/OP-ILL-KID-KILLER/);assert.match(archive,/OP-SLAB-BACCARAT/);
 const source=readFileSync('app/one-piece-collectibles/sourcing-catalog.tsx','utf8');
 assert.match(source,/No stock or supplier-direct shipping is promised/);assert.match(source,/not a selling quote/);assert.match(source,/Market reference pending/);assert.match(source,/customerSourcingSkus.includes/);assert.match(source,/Watchlist only · no order or payment/);
 assert.equal([...source.matchAll(/code:'OP-MERCH-\d+'/g)].length,23);
 assert.match(source,/Supplier terms and image permission pending/);
 assert.doesNotMatch(source,/\b(?:buy now|add to cart)\b/i);
});

test('customer catalogue shows sourced estimates and dated market references without enabling checkout',()=>{
 const source=readFileSync('app/one-piece-collectibles/sourcing-catalog.tsx','utf8');
 assert.match(source,/NESTRUNE PRICE · USD/);
 assert.match(source,/marketMoney\(p.shelfCents\)/);
 assert.match(source,/Estimate · final price confirmed by quote/);
 assert.match(source,/Pending verified supplier price/);
 assert.match(source,/MARKET REFERENCE · USD/);
 assert.match(source,/dateTime=\{onePieceMarketDate\}/);
 const css=readFileSync('app/home-experience.css','utf8');
 assert.match(css,/\.op-source-photo img\{[^}]*object-fit:contain/);
});

test('merch candidate expansion is organized and source-linked without claiming supply',()=>{
 const source=readFileSync('app/one-piece-collectibles/sourcing-catalog.tsx','utf8');
 const ids=[...source.matchAll(/code:'(OP-MERCH-\d+)'/g)].map(x=>x[1]);
 assert.equal(new Set(ids).size,23);
 for(const category of ['Squishies & keychains','Plush & keychains','Figures & toys','Playmats & desk mats'])assert.ok(source.includes(category));
 assert.match(source,/One Piece accessory categories/);
 assert.match(source,/Pending verified supplier price/);
 assert.match(source,/Product details &amp; official art/);
 assert.match(source,/Supplier terms and image permission pending/);
});
