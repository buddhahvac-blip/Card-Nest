import test from 'node:test';
import assert from 'node:assert/strict';
import {authDestination,authReturnQuery,freePackAction,previewGrantKey,freePackStatusRequest,type FreePackClaim} from '../lib/free-pack';
import {packDefinitions,previewDropVersion} from '../lib/catalog';
import {freePoolCount,type PackCatalog} from '../lib/pack-store';
import {seasonManifest} from '../lib/season-manifest';

const claim:FreePackClaim={pack:'hatchling',status:'opened',entitlementId:'entitlement',opening:{id:'opening',pack:'hatchling',cards:[seasonManifest[25].id],created:'2026-12-08'}};
test('free pack status matches the existing release-specific grant keys, not paid or dungeon rewards',()=>{
 const q=freePackStatusRequest('collector');
 assert.deepEqual(q.params,['collector',packDefinitions.map(p=>`preview:${previewDropVersion}:collector:${p.id}`)]);
 assert.equal(previewGrantKey('collector','other'),'preview:collector:other');
 assert.match(q.sql,/e.user_id=\$1 AND e.grant_key=ANY/);
 assert.match(q.sql,/o.user_id=e.user_id/);
});
test('opening replay remains available even when new claims are paused',()=>{
 assert.equal(freePackAction({claim,available:false,signedIn:true,signupsEnabled:false}),'replay');
 assert.equal(freePackAction({claim:{...claim,opening:null,status:'unopened'},available:true,signedIn:true,signupsEnabled:true}),'open');
 assert.equal(freePackAction({available:true,signedIn:false,signupsEnabled:true}),'signup');
 assert.equal(freePackAction({available:true,signedIn:false,signupsEnabled:false}),'signin');
 assert.equal(freePackAction({available:true,signedIn:true,signupsEnabled:false}),'claim');
 assert.equal(freePackAction({available:false,signedIn:true,signupsEnabled:true}),'unavailable');
});
test('auth redirects only to known first-party destinations',()=>{
 assert.equal(authDestination('packs'),'/#packs');
 for(const next of [null,'https://example.com','//example.com','/admin'])assert.equal(authDestination(next),'/#My%20Nest');
});
test('mobile sign-in preserves known live destinations and valid invitations without open redirects',()=>{
 const room='12345678-1234-4123-8123-123456789abc';
 assert.equal(authDestination('live-discover'),'/live/discover');
 assert.equal(authDestination('live-sellers'),'/live/sellers');
 assert.equal(authDestination('live-practice',room),'/live/practice?room='+room);
 assert.equal(authReturnQuery('live-practice',room),'?next=live-practice&room='+room);
 assert.equal(authReturnQuery('packs',room),'?next=packs');
 for(const attack of ['//example.com','../admin','?redirect=https://example.com','https://evil.test','%2F%2Fevil.test',room+'&x=1']){
  assert.equal(authDestination('live-practice',attack),'/live/practice');
  assert.equal(authDestination(attack,room),'/#My%20Nest');
  assert.equal(authReturnQuery(attack,room),'');
 }
});
test('live pool count deduplicates eligible uploaded Guardians and fails closed',()=>{
 const cards=seasonManifest.slice(0,30).map(c=>({id:c.id,rarity:c.rarity,status:'approved',release_status:'preview',is_collectible:true,is_pack_eligible:true,art:'/fixture.webp',art_status:'live'}));
 const store:PackCatalog={paymentsEnabled:false,paymentMode:'off',cards,packs:packDefinitions.map(p=>({id:p.id,name:p.name,count:p.count,price_cents:p.priceCents,currency:'usd',sale_enabled:false,drop_version:previewDropVersion,drops:cards.map(c=>({card:c.id,weight:1}))}))};
 assert.equal(freePoolCount(store),30);
 assert.equal(freePoolCount(null),0);
 store.cards.pop();assert.equal(freePoolCount(store),0);
});
