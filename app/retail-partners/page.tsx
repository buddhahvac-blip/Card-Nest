import type {Metadata} from 'next';
import Link from 'next/link';
import PartnerOrder from './partner-order';
import './retail-partners.css';

export const metadata:Metadata={title:'Retail Partners',robots:{index:false,follow:true}};
export default function Page(){
 return <main className="nr-retail">
  <div className="nr-retail-shell">
   <header className="nr-retail-header">
    <Link href="/" className="nr-retail-brand" aria-label="NestRune home"><span aria-hidden="true" className="nr-retail-brand-mark">✧</span><span>Nest<span className="nr-retail-brand-gold">Rune</span><small>A WORLD WORTH COLLECTING</small></span></Link>
    <Link href="/" className="nr-retail-home">← Home</Link>
   </header>
   <section className="nr-retail-hero" aria-labelledby="retail-title">
    <div className="nr-retail-hero-copy">
     <div className="nr-retail-kicker"><span aria-hidden="true">✧</span> NESTRUNE WHOLESALE <span className="nr-retail-beta">BETA</span></div>
     <h1 id="retail-title">Retail <em>Partners</em></h1>
     <p>Build your next collection of inventory. Browse Pokémon and One Piece sealed products for your retail business on Hawaiʻi Island.</p>
     <a className="nr-retail-gold-button nr-retail-hero-cta" href="#retail-catalog">Explore dealer catalog <span aria-hidden="true">↓</span></a>
    </div>
    <div className="nr-retail-hero-seal" aria-hidden="true"><div className="nr-retail-seal-inner"><span>✧</span><strong>NR</strong><small>RETAIL PARTNERS</small></div></div>
   </section>
   <div className="nr-retail-trust" aria-label="Retail ordering process">
    <div><span aria-hidden="true">01</span><p><strong>Select inventory</strong><small>Choose products & quantities</small></p></div>
    <div><span aria-hidden="true">02</span><p><strong>Confirm your quote</strong><small>We verify stock and price</small></p></div>
    <div><span aria-hidden="true">03</span><p><strong>Arrange fulfillment</strong><small>Approve payment and pickup or delivery</small></p></div>
   </div>
   <PartnerOrder/>
   <footer className="nr-retail-footer"><span>✧ NestRune · Hawaiʻi Island</span><Link href="/">Return to NestRune</Link></footer>
  </div>
 </main>;
}
