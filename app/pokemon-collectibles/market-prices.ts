// Dated market snapshots from CCG Index (TCGplayer market data), not NestRune selling prices.
// Update these records after checking the linked exact product/variant. Never infer a quote from them.
export const marketPrices = {
 '30th Anniversary': {usd:119.39, asOf:'2026-12-01', productId:704143},
 'Destined Rivals': {usd:111.96, asOf:'2026-12-01', productId:624676},
 'Prismatic Evolutions': {usd:128.39, asOf:'2026-12-01', productId:593355},
 'Surging Sparks': {usd:120.72, asOf:'2026-12-01', productId:565630},
 'Pokémon 151': {usd:489.62, asOf:'2026-11-30', productId:503313},
 'Evolving Skies': {usd:461.57, asOf:'2026-11-29', productId:242443, variant:'Glaceon / Vaporeon / Sylveon / Espeon'},
 'Hidden Fates': {usd:592.87, asOf:'2026-11-30', productId:194729},
 'Crown Zenith': {usd:326.98, asOf:'2026-11-29', productId:453470},
 'Temporal Forces': {usd:138.29, asOf:'2026-12-02', productId:532845, variant:'Walking Wake'},
 'Paldea Evolved': {usd:202.83, asOf:'2026-12-02', productId:493974},
 'Obsidian Flames': {usd:252.56, asOf:'2026-11-30', productId:501264},
 'Paradox Rift': {usd:139.91, asOf:'2026-11-30', productId:512815, variant:'Roaring Moon'},
 'Silver Tempest': {usd:160.95, asOf:'2026-11-29', productId:283401},
 'Brilliant Stars': {usd:159.59, asOf:'2026-11-28', productId:256138},
} as const;

export type MarketProduct = keyof typeof marketPrices;
export function marketSource(product: MarketProduct) {
 return 'https://ccgindex.com/item/' + marketPrices[product].productId;
}
export function formatMarketPrice(product: MarketProduct) {
 return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(marketPrices[product].usd);
}
export function formatMarketDate(product: MarketProduct) {
 return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(marketPrices[product].asOf+'T00:00:00Z'));
}
