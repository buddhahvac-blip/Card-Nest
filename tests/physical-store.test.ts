import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {cartInput,inventoryInput,quoteCart,storePreviewEnabled,type Inventory} from '../lib/physical-store';
const item:Inventory={sku:'PK-1',name:'Exact ETB',category:'pokemon',condition:'sealed',price_cents:5500,quantity:2,photo_path:'/physical-store/real/item.webp',verified:true,revision:1};
test('inventory and cart reject forged price, invalid SKU, fractional quantity and unsafe image',()=>{
 assert.equal(inventoryInput.safeParse(item).success,true);
 for(const bad of [{...item,photo_path:''},{...item,photo_path:'https://evil.test/a.png'},{...item,quantity:1.5},{...item,price_cents:-1}])assert.equal(inventoryInput.safeParse(bad).success,false);
 assert.equal(cartInput.safeParse({items:[{sku:'PK-1',quantity:1,price_cents:1}]}).success,false);
 assert.equal(cartInput.safeParse({items:[{sku:'PK-1',quantity:1.5}]}).success,false);
});
test('server calculates approved subtotal and refuses duplicates, unavailable or excessive stock',()=>{
 assert.equal(quoteCart({items:[{sku:'PK-1',quantity:2}]},[item]).subtotalCents,11000);
 for(const items of [[{sku:'PK-1',quantity:3}],[{sku:'PK-2',quantity:1}],[{sku:'PK-1',quantity:1},{sku:'PK-1',quantity:1}]])assert.throws(()=>quoteCart({items},[item]));
 assert.equal(quoteCart({items:[{sku:'PK-1',quantity:1}]},[item]).paymentEnabled,false);
 assert.equal(storePreviewEnabled({}),false);assert.equal(storePreviewEnabled({PHYSICAL_STORE_PREVIEW_ENABLED:'true'}),true);
});
test('additive migration enforces inventory safety and excludes draft or out-of-stock rows',async()=>{
 const pg=new PGlite();
 try{await pg.exec('CREATE SCHEMA cardnest_v1');await pg.exec(readFileSync('drizzle/0013_physical_store.sql','utf8'));await pg.exec(readFileSync('drizzle/0013_physical_store.sql','utf8'));
 await pg.query("INSERT INTO cardnest_v1.physical_inventory(sku,name,category,condition,price_cents,quantity,photo_path,verified,updated_by) VALUES('PK-1','Exact ETB','pokemon','sealed',5500,2,'/physical-store/real/item.webp',true,'owner'),('PK-2','Draft ETB','pokemon','sealed',5500,2,'',false,'owner')");
 assert.equal((await pg.query('SELECT sku FROM cardnest_v1.physical_inventory WHERE verified=true AND quantity>0')).rows.length,1);
 await assert.rejects(pg.query("UPDATE cardnest_v1.physical_inventory SET quantity=-1 WHERE sku='PK-1'"));
 await assert.rejects(pg.query("UPDATE cardnest_v1.physical_inventory SET verified=true WHERE sku='PK-2'"));
 }finally{await pg.close()}
});
