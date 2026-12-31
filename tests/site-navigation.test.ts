import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {navigationDungeon,navigationGroups,navigationHome,navigationAccount,navigationPacks,navigationMobileQuickLinks} from '../lib/site-navigation';

test('grouped navigation retains existing destinations and new collector entry points',()=>{
 const items=[navigationHome,navigationAccount,navigationPacks,...navigationGroups.flatMap(g=>g.items)];
 assert.deepEqual(navigationGroups.map(g=>g.label),['Shop','Hatch Foil Live','Collect & Play','More']);
 assert.equal(new Set(items.map(i=>i.href)).size,items.length);
 for(const item of items){
   const route=item.href.split('#')[0];
   assert.ok(existsSync('app'+(route==='/'?'':route)+'/page.tsx'),item.href);
   assert.doesNotMatch(item.href,/^\/admin|#(?:Nest%20Mind|NestForge|Art%20Studio)/);
 }
 for(const href of ['/#Explore','/#Season%201','/#Discover','/#My%20Nest','/#packs','/retail-partners','/pokemon-collectibles','/one-piece-collectibles','/play','/live','/live/discover','/live/sellers'])assert.ok(items.some(i=>i.href===href),href);
 assert.match(items.find(i=>i.href==='/shop')?.note??'',/checkout disabled/);
 assert.match(items.find(i=>i.href==='/live')?.note??'',/coming soon/);
});

test('home uses original artwork, preserved links and responsive disclosure menus',()=>{
 const ui=readFileSync('app/ui.tsx','utf8');
 const header=readFileSync('app/site-navigation.tsx','utf8');
 const home=readFileSync('app/home-experience.tsx','utf8');
 assert.match(ui,/<SiteNavigation page=\{page\} go=\{go\} goPacks=\{goPacks\}/);
 assert.match(header,/aria-expanded=\{expanded\}/);
 assert.match(header,/hidden=\{!expanded\}/);
 assert.match(header,/event.key!=='Escape'/);
 assert.match(header,/aria-label="My Nest"/);
 assert.match(home,/nestrune-collector-banner\.webp/);
 for(const name of ['nestrune-crest.webp','nestrune-world-logo.webp','nestrune-collector-banner.webp']){
   const bytes=readFileSync('public/brand/'+name);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
   assert.ok(bytes.length < 500_000, name+' is optimized for web');
 }
});

test('mobile navigation exposes direct collector paths and retains thumb-friendly access',()=>{
 assert.deepEqual(navigationMobileQuickLinks.map(i=>i.href),['/pokemon-collectibles','/one-piece-collectibles','/live']);
 const header=readFileSync('app/site-navigation.tsx','utf8');
 const css=readFileSync('app/site-navigation.module.css','utf8');
 const auth=readFileSync('app/auth/page.tsx','utf8');
 const live=readFileSync('app/live/practice/room.tsx','utf8');
 assert.match(header,/navigationMobileQuickLinks\.map/);
 assert.match(css,/\.quickLinks\{display:none\}/);
 assert.match(css,/\.quickLinks a\{[^}]*min-height:44px/);
 assert.match(auth,/authDestination\(q\.get\('next'\),q\.get\('room'\)\)/);
 assert.match(live,/authReturnQuery\('live-practice',invitedRoom\)/);
});

test('Rune Dungeon is the primary always-visible play entry, with Nest Battles still available',()=>{
 const items=navigationGroups.find(g=>g.label==='Collect & Play')!.items;
 assert.equal(items[0].href,'/rune-dungeon');
 assert.ok(items.some(i=>i.href==='/play'));
 assert.equal(navigationDungeon.href,'/rune-dungeon');
 const header=readFileSync('app/site-navigation.tsx','utf8');
 const css=readFileSync('app/site-navigation.module.css','utf8');
 const home=readFileSync('app/home-experience.tsx','utf8');
 assert.match(header,/href=\{navigationDungeon.href\}/);
 assert.match(css,/\.dungeon\{grid-row:2;grid-column:1\/-1;/);
 assert.match(home,/<Link className="cn-primary-cta" href="\/rune-dungeon">PLAY RUNE DUNGEON/);
 assert.match(home,/<Link className="cn-secondary-cta" href="\/play">TRY PRACTICE BATTLE/);
});
