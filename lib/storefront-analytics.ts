import {z} from 'zod';
export const publicPages=['home','pokemon-collectibles','one-piece-collectibles','retail-partners','shop','rune-dungeon','team-campaign','play','season-one','showcase','albums','digital-card-game','guides','guardian-cards','themes','about','join','beta','live','live-discover'] as const;
export const storefrontClicks=['open-pokemon-shop','open-one-piece-shop','open-retail-partners','open-digital-shop','pokemon-contact','pokemon-request','one-piece-contact','one-piece-request','retail-contact'] as const;
export const referralCategories=['direct-unknown','internal','google','bing','yahoo','facebook','instagram','tiktok','youtube','reddit','whatnot','other-external'] as const;
const exact:Record<string,typeof publicPages[number]>={'/':'home','/pokemon-collectibles':'pokemon-collectibles','/one-piece-collectibles':'one-piece-collectibles','/retail-partners':'retail-partners','/shop':'shop','/rune-dungeon':'rune-dungeon','/rune-dungeon/team-campaign':'team-campaign','/play':'play','/season-one':'season-one','/showcase':'showcase','/albums':'albums','/digital-card-game':'digital-card-game','/guides':'guides','/about':'about','/join':'join','/beta':'beta','/live':'live','/live/discover':'live-discover'};
export function pageCategory(path:string|null){if(!path||path.includes('?')||path.includes('#'))return null;const p=path.replace(/\/+$/,'')||'/';if(Object.hasOwn(exact,p))return exact[p];if(/^\/cards\/[^/]+$/.test(p))return 'guardian-cards';if(/^\/themes\/[^/]+$/.test(p))return 'themes';if(/^\/guides\/[^/]+$/.test(p))return 'guides';return null}
const knownShop:Record<string,typeof storefrontClicks[number]>={'/pokemon-collectibles':'open-pokemon-shop','/one-piece-collectibles':'open-one-piece-shop','/retail-partners':'open-retail-partners','/shop':'open-digital-shop'};
export function shopClickCategory(href:string,origin:string,path:string,opts:{pokemonContact?:boolean}={}):typeof storefrontClicks[number]|null{
 if(!pageCategory(path)||!href)return null;
 if(href==='#request-order'&&opts.pokemonContact){if(path==='/pokemon-collectibles')return 'pokemon-contact';if(path==='/one-piece-collectibles')return 'one-piece-contact'}
 if(href.toLowerCase().startsWith('mailto:')){if(path==='/pokemon-collectibles'&&opts.pokemonContact)return 'pokemon-contact';if(path==='/one-piece-collectibles')return 'one-piece-contact';if(path==='/retail-partners')return 'retail-contact';return null}
 try{const u=new URL(href,origin);if(u.origin!==origin)return null;const p=u.pathname.replace(/\/+$/,'')||'/';if(p===path||!Object.hasOwn(knownShop,p))return null;return knownShop[p]}catch{return null}
}
export function referralCategory(referrer:string,origin:string):typeof referralCategories[number]{
 if(!referrer)return 'direct-unknown';
 try{const u=new URL(referrer);if(u.origin===origin)return 'internal';if(!['http:','https:'].includes(u.protocol))return 'direct-unknown';const h=u.hostname.toLowerCase().replace(/\.$/,'');const is=(d:string)=>h===d||h.endsWith('.'+d);
 if(is('google.com')||is('google.co.uk')||is('google.ca')||is('google.com.au'))return 'google';
 if(is('bing.com'))return 'bing';if(is('yahoo.com'))return 'yahoo';if(is('facebook.com')||is('fb.com'))return 'facebook';if(is('instagram.com'))return 'instagram';if(is('tiktok.com'))return 'tiktok';if(is('youtube.com')||is('youtu.be'))return 'youtube';if(is('reddit.com')||is('redd.it'))return 'reddit';if(is('whatnot.com'))return 'whatnot';return 'other-external';
 }catch{return 'direct-unknown'}
}
const id=z.string().uuid();
export const storefrontAnalyticsSchema=z.discriminatedUnion('event',[z.strictObject({event:z.literal('page-view'),session:id,dimension:z.enum(publicPages)}),z.strictObject({event:z.literal('storefront-click'),session:id,dimension:z.enum(storefrontClicks)}),z.strictObject({event:z.literal('traffic-source'),session:id,dimension:z.enum(referralCategories)})]);
export type StorefrontAnalytics=z.infer<typeof storefrontAnalyticsSchema>;
export async function recordStorefrontAnalytics(query:(sql:string,params:unknown[])=>Promise<unknown>,raw:unknown,day=new Date().toISOString().slice(0,10)){
 const e=storefrontAnalyticsSchema.parse(raw);if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Invalid day');
 // Persist only aggregate labels and counts: no session, referrer URL, email, address or product ID.
 await query('INSERT INTO analytics_daily(day,event,dimension,count) VALUES($1,$2,$3,1) ON CONFLICT(day,event,dimension) DO UPDATE SET count=analytics_daily.count+1',[day,e.event,e.dimension]);
}
