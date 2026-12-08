import type {Metadata} from 'next';
import Link from 'next/link';
import {searchIndexingApproved} from '@/lib/site';
import styles from './live.module.css';

const title='Hatch Foil Live — Collector shows by NestRune';
const description='Discover Hatch Foil Live, our upcoming multi-seller live collector marketplace for trading cards, singles and transparent auctions. Explore the free NestRune beta while shows are in private testing.';
export const metadata:Metadata={title,description,alternates:{canonical:'/live'},robots:{index:searchIndexingApproved,follow:searchIndexingApproved},openGraph:{title,description,url:'/live',type:'website'},twitter:{card:'summary',title,description}};
export default function LivePage(){
 return <main className={styles.shell}>
  <header className={styles.top}><Link href="/">✧ NestRune</Link><nav className={styles.discoveryNav} aria-label="Collector navigation"><Link href="/pokemon-collectibles">Pokémon</Link><Link href="/one-piece-collectibles">One Piece</Link><Link href="/join">Join the beta</Link></nav></header>
  <section className={styles.discoveryHero}>
   <div className={styles.discoveryCopy}><span className={styles.badge}>COMING SOON · PRIVATE TESTING</span><h1>Hatch Foil <em>Live.</em></h1><p>Discover independent streamers, collector shops and live trading card shows — all in one NestRune marketplace.</p><div className={styles.discoveryActions}><Link className={styles.primaryLink} href="/#packs">Explore free NestRune packs <span aria-hidden="true">→</span></Link><Link className={styles.secondaryLink} href="/pokemon-collectibles">Explore the collector shop</Link></div><small>Public shows and purchases are not available yet. No payment details required to explore the beta.</small></div>
   <div className={styles.discoveryVisual} aria-label="Illustration of a Hatch Foil stage in preparation"><div className={styles.visualLabel}><span className={styles.offlineDot}/> STUDIO IN PREPARATION</div><div className={styles.visualCards} aria-hidden="true"><i/><i/><i><span>◇</span><b>HATCH<br/>FOIL</b></i></div><div className={styles.visualBottom}><span>THE COLLECTOR'S TABLE</span><strong>Something worth discovering.</strong><small>Illustrative stage · not a live broadcast</small></div></div>
  </section>
  <section className={styles.discoverySection} aria-labelledby="show-heading">
   <span className={styles.kicker}>THE EXPERIENCE</span><h2 id="show-heading">Built around the collector.</h2><p>Our planned marketplace brings independent sellers, collectors and their communities together.</p>
   <div className={styles.discoveryGrid}>
    <article><span>01 / DISCOVER</span><h3>See the cards up close</h3><p>Watch the host showcase specific cards, condition and collecting details.</p></article>
    <article><span>02 / COLLECT</span><h3>Clear prices. Clear rules.</h3><p>Follow featured items, transparent timed auctions and fixed-price listings once checkout is ready.</p></article>
    <article><span>03 / CONNECT</span><h3>Be part of the show</h3><p>Join the collector community through moderated live interaction.</p></article>
   </div>
  </section>
  <section className={styles.discoveryBand}><div><span className={styles.kicker}>SHOW SCHEDULE</span><h2>Public shows are not scheduled yet.</h2><p>Until then, discover Pokémon and One Piece collectibles, or join the NestRune digital card game beta.</p></div><div className={styles.discoveryActions}><Link className={styles.primaryLink} href="/join">Explore free beta access</Link><Link className={styles.secondaryLink} href="/live/discover">Browse practice shows</Link><Link className={styles.secondaryLink} href="/one-piece-collectibles">Browse One Piece</Link></div></section>
  <section className={styles.discoveryBand}><div><span className={styles.kicker}>FOR INDEPENDENT STREAMERS</span><h2>Build your own collector channel.</h2><p>Sell through your own show, your own products and your own community. The independent seller pilot is being prepared.</p></div><Link className={styles.primaryLink} href="/live/sellers">Explore Seller Studio</Link></section>
  <footer className={styles.discoveryFoot}><span>Hatch Foil Live · by NestRune</span><Link href="/live/sellers">Seller studio</Link><Link href="/live/studio">Host rehearsal studio</Link><Link href="/privacy">Privacy</Link></footer>
 </main>
}
