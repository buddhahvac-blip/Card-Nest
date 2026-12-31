import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {retailCatalog} from '../lib/retail-catalog';
import {retailProductPhotos} from '../lib/retail-product-photos';
test('One Piece expansion preserves existing in-hand inventory, with 28 separate source-catalog products',()=>{
 const products=retailCatalog.filter(p=>p.game==='One Piece');
 assert.equal(products.length,28);assert.equal(new Set(products.map(p=>p.sku)).size,28);
 for(const p of products){const img=retailProductPhotos[p.sku];assert.ok(img&&existsSync('public'+img));}
 const page=readFileSync('app/one-piece-collectibles/page.tsx','utf8');
 assert.match(page,/<OnePieceSourcingCatalog\/>/);assert.match(page,/<OnePieceCatalog groups=/);assert.match(page,/24|sum\(sealed\)\+sum\(packs\)\+sum\(graded\)/);
 const source=readFileSync('app/one-piece-collectibles/sourcing-catalog.tsx','utf8');
 assert.match(source,/No stock or supplier-direct shipping is promised/);assert.match(source,/not a selling quote/);assert.match(source,/Market reference pending/);assert.match(source,/Watchlist only · no order or payment/);
 assert.equal([...source.matchAll(/code:'OP-MERCH-\d+'/g)].length,10);
 assert.match(source,/Supplier terms and image permission pending/);
 assert.doesNotMatch(source,/\b(?:buy now|add to cart)\b/i);
});
