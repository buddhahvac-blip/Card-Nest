import Link from 'next/link';
import type {Metadata} from 'next';
import ShopTracking from './shop-tracking';
import OrderRequest from './order-request';
import './pokemon-collectibles.css';
import { marketPrices, marketSource, formatMarketPrice, formatMarketDate, type MarketProduct } from './market-prices';

export const metadata:Metadata={title:'Pokémon Elite Trainer Boxes and Sealed TCG | Collector Shop',description:'Explore NestRune’s Pokémon Elite Trainer Box selection in Hawaiʻi. Request stock confirmation, real item photos and a shipping quote before ordering.',alternates:{canonical:'/pokemon-collectibles'},openGraph:{title:'NestRune Pokémon Collector Shop',description:'Sealed Pokémon TCG products from Hawaiʻi. Browse available ETBs and request a confirmed quote.',url:'/pokemon-collectibles'}};

const retailPhoto=(sku:string)=>'/retail-partners/products/'+sku+'.webp';
const cards=[
 {title:'Destined Rivals',stock:1,image:retailPhoto('E07')},
 {title:'Prismatic Evolutions',stock:0,image:retailPhoto('E13')},
 {title:'Surging Sparks',stock:0,image:retailPhoto('E14')}
] as const;
const sourcing=[
 {title:'Pokémon 151',file:'pokemon-151'},
 {title:'Evolving Skies',file:'evolving-skies'},
 {title:'Hidden Fates',file:'hidden-fates'},
 {title:'Crown Zenith',file:'crown-zenith'},
 {title:'Temporal Forces',file:'temporal-forces'},
 {title:'Paldea Evolved',file:'paldea-evolved'},
 {title:'Obsidian Flames',file:'obsidian-flames'},
 {title:'Paradox Rift',file:'paradox-rift'},
 {title:'Silver Tempest',file:'silver-tempest'},
 {title:'Brilliant Stars',file:'brilliant-stars'}
] as const;
const email=(name:string)=>'mailto:cardnestsupport@gmail.com?subject='+encodeURIComponent('NestRune collector inquiry: '+name);

function ProductPhoto({name,src,eager=false}:{name:string;src:string;eager?:boolean}){
 return <a className="nr-poke-photo" href={src} target="_blank" rel="noopener noreferrer" aria-label={'Enlarge packaging reference for '+name}><img src={src} alt={name+' packaging reference'} loading={eager?'eager':'lazy'} decoding="async"/></a>;
}
function StockBadge({stock}:{stock:number}){
 return <span className={'nr-poke-stock '+(stock?'nr-poke-stock-reported':'nr-poke-stock-restock')}><i aria-hidden="true"/>{stock?'Availability unconfirmed':'Request sourcing'}</span>;
}


function MarketPrice({product,featured=false}:{product:MarketProduct;featured?:boolean}){
 const reference=marketPrices[product];
 return <div className={'nr-poke-price nr-poke-market'+(featured?' nr-poke-market-feature':'')}>
  <small>MARKET PRICE · USD</small>
  <strong>{formatMarketPrice(product)}</strong>
  {'variant' in reference&&<span className="nr-poke-market-variant">{reference.variant}</span>}
  <a className="nr-poke-market-source" href={marketSource(product)} target="_blank" rel="noopener noreferrer" aria-label={'View market price source for '+product}>TCGplayer via CCG Index <span aria-hidden="true">↗</span></a>
  <time dateTime={reference.asOf}>{formatMarketDate(product)}</time>
  <span className="nr-poke-market-quote">Market reference only · request NestRune price</span>
 </div>;
}

export default function CollectorShop(){
 return <main className="nr-poke"><ShopTracking/>
  <div className="nr-poke-shell">
   <header className="nr-poke-header">
    <Link href="/" className="nr-poke-brand" aria-label="NestRune home"><span aria-hidden="true">✧</span><span>Nest<em>Rune</em><small>A WORLD WORTH COLLECTING</small></span></Link>
    <nav className="nr-poke-nav" aria-label="Other collectibles">{process.env.PHYSICAL_STORE_PREVIEW_ENABLED==='true'&&<Link href="/shop">Shop preview</Link>}<Link href="/one-piece-collectibles">One Piece</Link><Link href="/">← Home</Link></nav>
   </header>
   <section className="nr-poke-hero" aria-labelledby="pokemon-title">
    <div className="nr-poke-cover" aria-hidden="true">
     <div className="nr-poke-cover-panel cover-prism"><img src={retailPhoto('E08')} alt="" fetchPriority="high" decoding="async"/></div>
     <div className="nr-poke-cover-panel cover-pika"><img src={retailPhoto('E02')} alt="" fetchPriority="high" decoding="async"/></div>
     <div className="nr-poke-cover-panel cover-flame"><img src={retailPhoto('E27')} alt="" fetchPriority="high" decoding="async"/></div>
    </div>
    <div className="nr-poke-hero-copy">
     <span className="nr-poke-kicker">✧ NESTRUNE COLLECTOR SHOP <b>2026</b></span>
     <h1 id="pokemon-title">Pokémon<br/><em>Collectibles</em></h1>
     <p>Explore sealed Pokémon TCG products, Elite Trainer Boxes and sought-after collections. From Hawaiʻi, for collectors.</p>
     <div className="nr-poke-hero-actions"><a className="nr-poke-gold" href="#pokemon-catalog">Explore the collection <span aria-hidden="true">↓</span></a><a className="nr-poke-outline" data-shop-select="Other Pokémon product" data-shop-inquiry="General Pokemon order" href="#request-order">Request a quote ↗</a></div>
    </div>
    <span className="nr-poke-hero-caption">POKÉMON TCG · PACKAGING ART</span>
   </section>
   <div className="nr-poke-trust" aria-label="Collector ordering process">
    <div><span aria-hidden="true">01</span><p><strong>Explore the collection</strong><small>Choose a product you love</small></p></div>
    <div><span aria-hidden="true">02</span><p><strong>Confirm availability</strong><small>Receive pricing and item photos</small></p></div>
    <div><span aria-hidden="true">03</span><p><strong>Arrange fulfillment</strong><small>Approve shipping, terms and payment</small></p></div>
   </div>
   <nav className="nr-poke-hero-actions" aria-label="Shop categories" style={{display:'flex',flexWrap:'wrap',gap:12,margin:'24px 0'}}><a className="nr-poke-outline" href="#pokemon-catalog">Elite Trainer Boxes</a><a className="nr-poke-outline" href="#slabs">Graded Slabs</a><a className="nr-poke-outline" href="#booster-packs">Booster Packs</a><a className="nr-poke-outline" href="#premium-collections">Premium Collections</a></nav>
   <section id="pokemon-catalog" className="nr-poke-section" aria-labelledby="pokemon-catalog-title">
    <div className="nr-poke-section-head"><div><span className="nr-poke-kicker">THE COLLECTOR COLLECTION</span><h2 id="pokemon-catalog-title">Elite Trainer Boxes</h2><p>Featured release and more ETBs in the Nest.</p></div><a href="#request-order" className="nr-poke-outline">Request a quote ↗</a></div>
    <div className="nr-poke-notice"><span aria-hidden="true">◇</span><p><strong>Quote first, payment later.</strong> Historical stock counts are not current availability. Request confirmation before ordering. Photos are packaging references, not exact inventory. Shipping, taxes and terms are confirmed in writing before payment.</p></div>
    <div className="nr-poke-market-notice"><strong>Market price guide</strong><p>Dated US market references for sealed, standard English ETBs, not live quotes or guaranteed selling prices. Prices change; Hawaiʻi pricing, availability, taxes and shipping may differ.</p></div>
    <article className="nr-poke-feature">
     <div className="nr-poke-feature-media"><ProductPhoto name="30th Anniversary Elite Trainer Box" src={retailPhoto('E04')} eager/><span className="nr-poke-media-note">Packaging reference · not confirmed stock</span></div>
     <div className="nr-poke-feature-copy"><span className="nr-poke-kicker">✦ FEATURED · 30TH CELEBRATION</span><h3>30th Anniversary <em>Elite Trainer Box</em></h3><MarketPrice product="30th Anniversary" featured/><StockBadge stock={2}/><p>Request current availability, a firm selling price and actual item photos before ordering.</p><a className="nr-poke-gold" data-shop-inquiry="30th Anniversary ETB" data-shop-select="30th Anniversary ETB" href="#request-order">Ask about availability <span aria-hidden="true">↗</span></a></div>
    </article>
    <div className="nr-poke-subhead"><h3>More ETBs in the Nest</h3><span>Subject to confirmation</span></div>
    <div className="nr-poke-products">{cards.map(p=><article className="nr-poke-card" key={p.title}>
     <div className="nr-poke-card-top"><span>◆ POKÉMON TCG</span><span>ETB</span></div>
     <ProductPhoto src={p.image} name={p.title+' Elite Trainer Box'}/>
     <div className="nr-poke-card-body"><h3>{p.title}</h3><p>Elite Trainer Box · English</p></div>
     <StockBadge stock={p.stock}/><MarketPrice product={p.title}/>
     <a className={p.stock?'nr-poke-gold':'nr-poke-outline'} data-shop-inquiry={p.title} data-shop-select={p.title} href="#request-order">{p.stock?'Request a quote':'Request restock'} <span aria-hidden="true">↗</span></a>
    </article>)}</div>
   </section>
   <section className="nr-poke-section" aria-labelledby="pokemon-restock-title">
    <div className="nr-poke-section-head"><div><span className="nr-poke-kicker">THE COLLECTION ARCHIVE</span><h2 id="pokemon-restock-title">Explore more collections</h2><p>Request sourcing and current availability.</p></div></div>
    <div className="nr-poke-archive">{sourcing.map(p=><article className="nr-poke-card nr-poke-archive-card" key={p.title}>
     <div className="nr-poke-card-top"><span>◆ POKÉMON TCG</span><span>ETB</span></div>
     <ProductPhoto name={p.title+' Elite Trainer Box'} src={'/collector/products/'+p.file+'.webp'}/>
     <div className="nr-poke-card-body"><h3>{p.title}</h3><p>Elite Trainer Box · English</p></div>
     <StockBadge stock={0}/><MarketPrice product={p.title}/><a className="nr-poke-outline" data-shop-inquiry={'Restock '+p.title} href={email('Restock request: '+p.title)}>Request restock <span aria-hidden="true">↗</span></a>
    </article>)}</div>
    <p className="nr-poke-reference-note">Product images show example packaging; artwork variants may differ. Archived items require availability confirmation before purchase.</p>
   </section>
   <section id="slabs" className="nr-poke-section" aria-labelledby="slabs-title"><div className="nr-poke-section-head"><div><span className="nr-poke-kicker">GRADED COLLECTION</span><h2 id="slabs-title">Pokémon Slabs</h2><p>Explore professionally graded Pokémon cards. Request a specific card, grading company or grade.</p></div><a className="nr-poke-gold" data-shop-inquiry="Graded Pokémon slab" data-shop-select="Graded Pokémon slab" href="#request-order">Request a slab ↗</a></div><div className="nr-poke-notice"><span aria-hidden="true">◇</span><p>Availability and NestRune selling price confirmed on request. No payment is taken until your order is confirmed.</p></div></section>
<section id="booster-packs" className="nr-poke-section" aria-labelledby="booster-packs-title"><div className="nr-poke-section-head"><div><span className="nr-poke-kicker">PACK BY PACK</span><h2 id="booster-packs-title">Individual Booster Packs</h2><p>Choose English or Japanese booster packs individually, starting with just one pack. Specify your preferred set and quantity.</p></div><a className="nr-poke-gold" data-shop-inquiry="Individual Pokémon booster pack" data-shop-select="Individual Pokémon booster pack" href="#request-order">Request booster packs ↗</a></div><div className="nr-poke-notice"><span aria-hidden="true">◇</span><p>Availability and NestRune selling price confirmed on request. No payment is taken until your order is confirmed.</p></div></section>
<section id="premium-collections" className="nr-poke-section" aria-labelledby="premium-collections-title"><div className="nr-poke-section-head"><div><span className="nr-poke-kicker">PREMIUM COLLECTIONS</span><h2 id="premium-collections-title">30th Anniversary Ultra Premium Collection</h2><p>Request availability and a confirmed price for the 30th Anniversary UPC.</p></div><a className="nr-poke-gold" data-shop-inquiry="30th Anniversary Ultra Premium Collection" data-shop-select="30th Anniversary Ultra Premium Collection" href="#request-order">Request UPC ↗</a></div><div className="nr-poke-notice"><span aria-hidden="true">◇</span><p>Availability and NestRune selling price confirmed on request. No payment is taken until your order is confirmed.</p></div></section>
   <OrderRequest/>
   <section className="nr-poke-world"><div><span className="nr-poke-kicker">MORE THAN A CARD SHOP</span><h2>Enter the NestRune world</h2><p>Collect digital Guardians. Battle rivals. Explore Rune Dungeons.</p><Link href="/" className="nr-poke-gold">Explore NestRune.app →</Link></div><div className="nr-poke-world-seal" aria-hidden="true"><span>✧</span><strong>NR</strong><small>THE NESTRUNE WORLD</small></div></section>
   <div className="nr-poke-extra"><section><span className="nr-poke-kicker">COLLECTOR SERVICES</span><h2>Graded cards &amp; raw singles</h2><p>Ask about available cards, slabs and sourcing requests.</p><a className="nr-poke-outline" data-shop-inquiry="Graded cards and singles" data-shop-select="Graded cards and singles" href="#request-order">Send a request ↗</a></section><section><span className="nr-poke-kicker">YOUR COLLECTION</span><h2>Sell or consign</h2><p>Have a collection? Contact NestRune about possible consignment.</p><a className="nr-poke-outline" data-shop-inquiry="Consignment" href={email('Consignment')}>Get in touch ↗</a></section></div>
   <footer className="nr-poke-footer"><p>Current inventory and selling prices must be confirmed before ordering. Checkout is not yet enabled for physical collectibles; no charge occurs by clicking an inquiry link. Request shipping, taxes, handling and refund terms in writing before purchase. Archived collections are available by sourcing inquiry only. Product images and hero art show reference packaging, not photographs of the exact inventory. Request actual item photos before purchase. NestRune is an independent retailer, not affiliated with or endorsed by Nintendo, Pokémon, or The Pokémon Company.</p><div><span>✧ NestRune · Hawaiʻi Island</span><Link href="/">Return to NestRune</Link></div></footer>
  </div>
 </main>;
}
