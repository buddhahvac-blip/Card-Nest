import {retailCatalog} from '@/lib/retail-catalog';
import {retailProductPhotos} from '@/lib/retail-product-photos';
import OrderRequest from '../pokemon-collectibles/order-request';

// Named, dated secondary market observations, not supplier quotes or inventory.
export const onePieceMarketDate='2026-12-30';
export const onePieceMarketSource='https://unboxtcg.com/pages/one-piece-booster-boxes';
export const onePieceMarketCents:Readonly<Partial<Record<string,number>>>={
 'EN-OP-05':98424,'EN-OP-09':57046,'EN-OP-11':49757,'EN-OP-13':39025,
 'EN-PRB-02':31063,'EN-OP-17':22934,'EN-OP-14':22766,
 'EN-OP-18':16285,'EN-EB-05':18957,'EN-OP-18-SP':773,'EN-EB-05-SP':1379,
 'EN-DP-13':2637,'EN-OP-16':17623,'EN-OP-15':24424,'EN-SET-SAIL':1659,
 'EN-ST-32':1428,'EN-ST-31':1715,'EN-OP-12':25565,'EN-OP-10':23872,
 'EN-ST-35':1181,'EN-ST-36':1059
};
export const featuredSourcingSkus=['EN-OP-18','EN-EB-05','EN-OP-17','EN-OP-18-SP','EN-EB-05-SP','EN-DP-13','EN-OP-16','EN-OP-15'] as const;
// Prioritize recent, lower-ticket products with named market evidence. Older premium
// boxes, unmatched Japanese references and unverified tins remain in owner review.
export const customerSourcingSkus:readonly string[]=[...featuredSourcingSkus,'EN-OP-14','EN-OP-12','EN-OP-10','EN-SET-SAIL','EN-ST-31','EN-ST-32','EN-ST-35','EN-ST-36'];
const marketMoney=(v:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100);
const productLabel=(p:typeof retailCatalog[number])=>p.sku+' · '+p.name+' · '+p.language+' · '+p.format;
const starterLabel=(p:typeof newDecks[number])=>p.code+' · '+p.name+' · English starter deck';
const merchLabel=(p:typeof onePieceMerchCandidates[number])=>p.code+' · '+p.name+' · '+p.brand;
const official='https://en.onepiece-cardgame.com/products/';
const newDecks=[
 {code:'ST-37',name:'The Desert Princess and the Pirates',reference:2033,official:official+'st37.html'},
 {code:'ST-38',name:'Baroque Works',reference:2237,official:official+'st38.html'}
] as const;
const upcoming=[
 {code:'EB-06',name:'East Blue',release:'January 29, 2027',official:official+'eb06.html'},
 {code:'OP-19',name:'Come In, World',release:'March 5, 2027',official:official+'op19.html'}
] as const;
// Exact manufacturer/brand references; no copied artwork or claim of supplier availability.
export const onePieceMerchCandidates=[
 {code:'OP-MERCH-01',name:'Chopper squishy keychain',category:'Squishies & keychains',brand:'Cinereplicas',size:'Compact character keychain',source:'https://cinereplicas.com/collections/one-piece/products/squishy-keychain-chopper',reference:null},
 {code:'OP-MERCH-02',name:'Gum-Gum Fruit squishy keychain',category:'Squishies & keychains',brand:'Cinereplicas',size:'Compact keychain',source:'https://cinereplicas.com/products/squishy-gum-gum-fruit-keychain',reference:null},
 {code:'OP-MERCH-03',name:'Chopper squishy',category:'Squishies & keychains',brand:'Cinereplicas',size:'18.3 × 15.2 × 11.4 cm',source:'https://cinereplicas.com/collections/one-piece/products/squishy-chopper',reference:2195},
 {code:'OP-MERCH-04',name:'Luffy plush keyring',category:'Plush & keychains',brand:'Cinereplicas',size:'13 × 8 cm',source:'https://cinereplicas.com/collections/one-piece/products/luffy-keyring-plush',reference:null},
 {code:'OP-MERCH-05',name:'Chopper plush keyring',category:'Plush & keychains',brand:'Cinereplicas',size:'Compact plush keyring',source:'https://cinereplicas.com/collections/one-piece/products/keyring-plush-chopper',reference:null},
 {code:'OP-MERCH-06',name:'Chopper 8-inch plush',category:'Plush & keychains',brand:'Moose Toys',size:'8 inches / 20 cm',source:'https://www.moosetoys.com/products/one-piece-plush-single-pack-chopper',reference:null},
 {code:'OP-MERCH-07',name:'Luffy Gear 5 action figure',category:'Figures & toys',brand:'Bandai Anime Heroes',size:'6.5-inch line · small parts; not for children under 3',source:'https://www.bandai.com/brands/anime-heroes/anime-heroes-one-piece/luffy-gear-5-one-piece-bntca-anime-heroes',reference:null},
 {code:'OP-MERCH-08',name:'Roronoa Zoro action figure',category:'Figures & toys',brand:'Bandai Anime Heroes',size:'6.5-inch line · small parts; not for children under 3',source:'https://www.bandai.com/brands/anime-heroes/anime-heroes-one-piece/roronoa-zoro',reference:null},
 {code:'OP-MERCH-09',name:'Official Playmat Limited Edition Vol. 6',category:'Playmats',brand:'Bandai',size:'Playmat and card; limited edition',source:'https://en.onepiece-cardgame.com/products/playmat_limited006.html',reference:3000},
 {code:'OP-MERCH-10',name:'Luffy & Bonney Playmat and Card Set',category:'Playmats',brand:'Bandai',size:'Event edition; limited quantities',source:'https://www.bandaicardgames-fest.com/26-27/en/orlando/products/510.html',reference:4300}
] as const;
export default function OnePieceSourcingCatalog(){
 const products=retailCatalog.filter(p=>p.game==='One Piece'&&customerSourcingSkus.includes(p.sku));
 const order=(sku:string)=>{const i=featuredSourcingSkus.indexOf(sku as typeof featuredSourcingSkus[number]);return i<0?100:i};
 const sorted=[...products].sort((a,b)=>order(a.sku)-order(b.sku));
 return <section className="op-sourcing" id="sourcing-catalog" aria-labelledby="op-sourcing-title">
  <div className="op-sourcing-head"><div><small>EXPLORE THE COLLECTION · SOURCING ON REQUEST</small><h2 id="op-sourcing-title">One Piece product catalog</h2><p>Discover recent English sealed card products and licensed collectibles. Our listed prices are estimates; compare them with the dated market references below. Availability, final price and fulfillment are confirmed by quote. No stock or supplier-direct shipping is promised.</p></div><a href="#one-piece-accessories" className="op-inquiry">Explore accessories ↓</a></div>
  <div className="op-source-note"><strong>Recent collector interest:</strong> OP-18 led One Piece sealed sales in TCGplayer's November 2026 report. OP-17 and EB-05 are also worth watching. <a href="https://seller.tcgplayer.com/blog/top-selling-sealed-products-november-2026" target="_blank" rel="noreferrer">Demand source ↗</a></div>
  <div className="op-source-grid">
    {sorted.map(p=>{const image=retailProductPhotos[p.sku];const market=onePieceMarketCents[p.sku];const hot=order(p.sku)<100;return <article key={p.sku} className="op-source-card" data-source-sku={p.sku}>
      {image&&<div className="op-source-photo"><img src={image} alt={p.name+' '+p.language+' '+p.format+' packaging reference'} loading="lazy" decoding="async"/><span>Packaging reference</span></div>}
      <div className="op-source-copy"><small>{p.language} · {p.sku}{hot?' · RECENT RELEASE':''}</small><h3>{p.name}</h3><p>{p.format}</p>
      <div className="op-price-comparison"><div className="op-source-market op-our-price"><small>NESTRUNE PRICE · USD</small><strong>{marketMoney(p.shelfCents)}</strong><span>Estimate · final price confirmed by quote</span></div>{market!==undefined?<div className="op-source-market"><small>MARKET REFERENCE · USD</small><strong>{marketMoney(market)}</strong><a href={onePieceMarketSource} target="_blank" rel="noreferrer">TCGplayer via UnboxTCG ↗</a><time dateTime={onePieceMarketDate}>Dec 30, 2026 · not a selling quote</time></div>:<p className="op-source-held">Market reference pending</p>}</div>
      <span className="op-source-held">Availability &amp; final price to confirm</span>
      <a className="op-inquiry" data-shop-select={productLabel(p)} data-shop-inquiry={productLabel(p)} href='#request-order'>Request a quote ↗</a></div>
    </article>})}
  </div>
  <h3 className="op-source-subhead">New starter decks</h3>
  <div className="op-source-new">
  {newDecks.map(p=><article key={p.code} className="op-source-card"><div className="op-source-copy"><small>ENGLISH · {p.code} · RELEASED DEC 18, 2026</small><h3>{p.name}</h3><p>Starter deck</p><div className="op-source-market op-our-price"><small>NESTRUNE PRICE · USD</small><span>Pending verified supplier price</span></div><div className="op-source-market"><small>MARKET REFERENCE · USD</small><strong>{marketMoney(p.reference)}</strong><a href={onePieceMarketSource} target="_blank" rel="noreferrer">TCGplayer via UnboxTCG ↗</a><time dateTime={onePieceMarketDate}>Dec 30, 2026 · not a selling quote</time></div><a href={p.official} target="_blank" rel="noreferrer">Official product details &amp; art ↗</a><span className="op-source-held">Confirm supply; image permission pending</span><a className="op-inquiry" data-shop-select={starterLabel(p)} data-shop-inquiry={starterLabel(p)} href='#request-order'>Request a quote ↗</a></div></article>)}
  </div>
  <h3 className="op-source-subhead">On the horizon</h3><p>Upcoming releases to watch, not available orders or preorders.</p>
  <div className="op-source-new">{upcoming.map(p=><article key={p.code} className="op-source-card"><div className="op-source-copy"><small>UPCOMING · {p.code}</small><h3>{p.name}</h3><p>Scheduled {p.release}</p><a href={p.official} target="_blank" rel="noreferrer">Official release &amp; artwork ↗</a><span className="op-source-held">Watchlist only · no order or payment</span></div></article>)}</div>
  <h3 id="one-piece-accessories" className="op-source-subhead">Accessories, toys &amp; gifts</h3><p>Explore officially identified merchandise for collectors and players. These are sourcing candidates, not stock listings; shipping, price and age suitability must be confirmed.</p>
  <div className="op-source-grid op-source-merch">{onePieceMerchCandidates.map(p=><article key={p.code} className="op-source-card" data-merch-sku={p.code}><div className="op-merch-marker" aria-hidden="true"><span>{p.category==='Playmats'?'◇':p.category==='Figures & toys'?'✦':'♡'}</span><small>{p.category}</small></div><div className="op-source-copy"><small>{p.brand} · {p.category}</small><h3>{p.name}</h3><p>{p.size}</p>{p.reference!==null&&<div className="op-source-market"><small>{p.brand==='Bandai'?'MANUFACTURER MSRP':'BRAND RETAIL REFERENCE'} · USD</small><strong>{marketMoney(p.reference)}</strong><time>Dec 30, 2026 · not a NestRune offer</time></div>}<a href={p.source} target="_blank" rel="noreferrer">Product details &amp; official art ↗</a><span className="op-source-held">Supplier terms and image permission pending</span><a className="op-inquiry" data-shop-select={merchLabel(p)} data-shop-inquiry={merchLabel(p)} href='#request-order'>Request a quote ↗</a></div></article>)}</div>
  <OrderRequest game='one-piece' catalogOptions={[...sorted.map(productLabel),...newDecks.map(starterLabel),...onePieceMerchCandidates.map(merchLabel)]}/>
  <p className="op-source-caption">Existing catalog imagery is packaging reference material, not photos of current inventory; rights remain with their respective owners. New product art is linked to its official reference while permission is pending. Market data is historical, not a guarantee of current prices or supplier costs.</p>
 </section>;
}
