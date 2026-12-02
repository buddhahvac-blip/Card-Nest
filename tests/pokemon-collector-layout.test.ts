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
