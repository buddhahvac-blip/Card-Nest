'use client';

import Image from 'next/image';
import Link from 'next/link';
import {ArrowRight,Compass,PackageOpen,Sparkles,Swords} from 'lucide-react';
import {GuardianCard} from './cards';
import {seasonCard} from '@/lib/season-manifest';

type Props={go:(page:string)=>void};

function scrollTo(id:string){
  document.getElementById(id)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}

export default function HomeExperience({go}:Props){
  const nestling=seasonCard('sproutling-001');
  const leafpaw=seasonCard('emberwing-002');

  return <>
    <section className="cn-brand-banner" aria-label="NestRune Trading Cards and Collectibles">
      <Image className="cn-brand-banner-art" src="/brand/nestrune-collector-banner.webp" alt="NestRune Trading Cards and Collectibles — gold NR dragon crest, Pokémon TCG and One Piece TCG artwork" width={1600} height={640} sizes="(max-width: 760px) 96vw, (max-width: 1540px) 90vw, 1440px" priority/>
      <div className="cn-brand-banner-bar">
        <div><span className="eyebrow">NESTRUNE · A WORLD WORTH COLLECTING</span><strong>Trading cards. Collectibles. Community.</strong></div>
        <div className="cn-brand-banner-actions">
          <Link className="cn-secondary-cta" href="/pokemon-collectibles">Pokémon</Link>
          <Link className="cn-secondary-cta" href="/one-piece-collectibles">One Piece</Link>
          <button data-traffic-click="free-packs" className="cn-primary-cta" onClick={()=>scrollTo('packs')}>FREE PACKS <ArrowRight size={16}/></button>
        </div>
      </div>
    </section>
    <section className="cn-world-hero cn-video-hero" aria-labelledby="nestrune-home-title">
      <Image className="cn-world-hero-image cn-world-hero-poster cn-hero-desktop-art" src="https://cdn.openart.ai/openart-uploads/production/attachment-transfers/6df6f2a383e82906d2fc9e00740d10dca412f30a28c80fc46210f7e44932ccf2.png" alt="Two legendary NestRune guardians clash with celestial magic above the Garden of Lands" fill quality={95} priority sizes="100vw"/>
      <Image className="cn-world-hero-image cn-world-hero-poster cn-hero-mobile-art" src="https://cdn.openart.ai/openart-uploads/production/attachment-transfers/50c489599f1858f63ed9794c52abb6d9eda3d71078891d66aa42317fd1df1a42.png" alt="" fill quality={95} sizes="(max-width: 780px) 100vw, 1px" aria-hidden="true"/>
      <div className="cn-world-hero-shade" aria-hidden="true"/>
      <div className="cn-world-hero-glow" aria-hidden="true"/>
      <div className="cn-world-copy">
        <span className="cn-season-pill"><Sparkles size={14}/> SEASON ONE · THE FIRST FLIGHT · FREE BETA</span>
        <h1 id="nestrune-home-title">Collect the Guardians.<br/><span>Build your Nest.</span><br/>Enter the Battle.</h1>
        <p>Discover original digital Guardians, build your personal collection in My Nest, and explore the Garden of Lands. Start with a free beta pack when available.</p>
        <div className="cn-hero-actions">
          <button data-traffic-click="free-packs" className="cn-primary-cta" onClick={()=>scrollTo('packs')}>EXPLORE FREE BETA PACKS <ArrowRight size={17}/></button>
          <button data-traffic-click="explore-world" className="cn-secondary-cta" onClick={()=>scrollTo('nestrune-paths')}>ENTER THE WORLD</button>
          <Link className="cn-text-cta" href="/play">TRY NEST BATTLES ↗</Link>
        </div>
        <div className="cn-hero-proof" aria-label="NestRune Season One overview">
          <span><strong>369</strong> Season One Guardians</span>
          <span><strong>21</strong> Founding Guardians</span>
          <span><strong>1</strong> connected world</span>
        </div>
      </div>
      <div className="cn-hero-card-stage" aria-label="Featured Season One Guardian">
        <div className="cn-hero-card-halo" aria-hidden="true"/>
        <div className="cn-hero-card"><GuardianCard id="sproutling-001" eager/></div>
        <div className="cn-hero-card-caption">
          <span>FIRST FLIGHT · #001</span>
          <strong>Nestling</strong>
          <small>Discover → Collect → Build → Battle</small>
        </div>
      </div>
      <div className="cn-world-caption">
        <Image src="/brand/nestrune-world-logo.webp" alt="NestRune world crest" width={44} height={44} className="cn-world-crest"/>
        <div><strong>THE GARDEN OF LANDS</strong><small>A living world built around your collection.</small></div>
      </div>
    </section>

    <section className="cn-founder-strip" aria-label="Season One pack collection">
      <div>
        <span className="eyebrow">FOUNDING FLIGHT · SEASON ONE LIVE</span>
        <h2>Four packs. One world to discover.</h2>
        <p>Explore Hatchling (1 card), Nest (3 cards), Guardian (5 cards), and Royal Nest (7 cards). Preview the openings or sign in to claim available free beta packs and save eligible cards to My Nest. Paid purchases are not open yet.</p>
      </div>
      <div className="cn-founder-actions">
        <button data-traffic-click="compare-packs" className="cn-primary-cta" onClick={()=>scrollTo('packs')}>COMPARE THE FOUR PACKS <ArrowRight size={17}/></button>
        <Link className="cn-secondary-cta" href="/join">JOIN THE FREE BETA</Link>
      </div>
    </section>

    <section className="cn-founder-strip" aria-label="Hatch Foil Live">
      <div><span className="eyebrow">HATCH FOIL LIVE · COMING SOON</span><h2>A new way to collect, together.</h2><p>Discover upcoming shows from independent streamers and collector shops on the Hatch Foil marketplace. Public shows are still in private testing.</p></div>
      <div className="cn-founder-actions"><Link className="cn-primary-cta" href="/live">DISCOVER HATCH FOIL LIVE <ArrowRight size={17}/></Link></div>
    </section>

    <section className="cn-path-section" id="nestrune-paths" aria-labelledby="choose-journey-title">
      <div className="cn-section-intro">
        <span className="eyebrow">CHOOSE YOUR JOURNEY</span>
        <h2 id="choose-journey-title">How will you enter NestRune?</h2>
        <p>Start with the part that excites you. Every path connects back to the same world, collection, and future battle system.</p>
      </div>
      <div className="cn-path-grid">
        <button data-traffic-click="discover-garden" className="cn-path-card" onClick={()=>scrollTo('garden-themes')}>
          <span className="cn-path-number">01</span><Compass size={30}/><span className="cn-path-kicker">DISCOVER</span>
          <strong>Explore the Garden</strong><p>Meet Guardians, discover themes and find the corner of the world that feels like yours.</p><span className="cn-path-link">ENTER THE LANDS <ArrowRight size={15}/></span>
        </button>
        <button data-traffic-click="choose-pack" className="cn-path-card featured" onClick={()=>scrollTo('packs')}>
          <span className="cn-path-number">02</span><PackageOpen size={30}/><span className="cn-path-kicker">COLLECT</span>
          <strong>Build Your Nest</strong><p>Open Season One packs, discover rarities and give every new Guardian a place in your collection.</p><span className="cn-path-link">CHOOSE A PACK <ArrowRight size={15}/></span>
        </button>
        <button data-traffic-click="battle" className="cn-path-card" onClick={()=>go('Nest Battles')}>
          <span className="cn-path-number">03</span><Swords size={30}/><span className="cn-path-kicker">BATTLE</span>
          <strong>Protect the Great Nest</strong><p>Turn the Guardians you love into a team built around timing, roles, counters and synergy.</p><span className="cn-path-link">PLAY THE V3 CONCEPT <ArrowRight size={15}/></span>
        </button>
      </div>
    </section>

    <section className="cn-v3-feature" aria-labelledby="v3-home-title">
      <div className="cn-v3-copy">
        <span className="cn-season-pill"><Swords size={14}/> V3 · NEST BATTLES</span>
        <h2 id="v3-home-title">Your cards are more than a collection.</h2>
        <p>The long-term NestRune loop is simple to understand: discover a Guardian, collect it, learn what makes it special, build a team, then find new combinations in battle.</p>
        <div className="cn-battle-chips" aria-label="Nest Battle strategy roles"><span>ATTACK</span><span>GUARD</span><span>SUPPORT</span><span>SYNERGY</span></div>
        <blockquote>Every rarity should have a reason to matter. A clever Common can still become the Guardian that wins the battle.</blockquote>
        <div className="cn-hero-actions">
          <Link className="cn-primary-cta" href="/play">PLAY PRACTICE BATTLE <ArrowRight size={17}/></Link>
          <button data-traffic-click="my-nest" className="cn-secondary-cta" onClick={()=>go('My Nest')}>BUILD YOUR NEST</button>
        </div>
        <small>V3 gameplay is an evolving prototype. Current battle values are balance targets, not final competitive rules.</small>
      </div>
      <div className="cn-battle-stage" aria-label="Two Season One Guardians facing off in the V3 concept">
        <article className="cn-battle-guardian left">
          <div className="cn-battle-card"><GuardianCard id="sproutling-001"/></div>
          <strong>{nestling?.name||'Nestling'}</strong>
          <span>{nestling?.theme||'Mystic'} · {nestling?.battleClass||'Scout'}</span>
          <div className="cn-mini-stats"><span>ATK {nestling?.attack??'—'}</span><span>DEF {nestling?.defense??'—'}</span><span>SPD {nestling?.speed??'—'}</span></div>
        </article>
        <div className="cn-versus"><span>V3</span><strong>VS</strong><small>NEST BATTLE</small></div>
        <article className="cn-battle-guardian right">
          <div className="cn-battle-card"><GuardianCard id="emberwing-002"/></div>
          <strong>{leafpaw?.name||'Leafpaw'}</strong>
          <span>{leafpaw?.theme||'Bloom'} · {leafpaw?.battleClass||'Scout'}</span>
          <div className="cn-mini-stats"><span>ATK {leafpaw?.attack??'—'}</span><span>DEF {leafpaw?.defense??'—'}</span><span>SPD {leafpaw?.speed??'—'}</span></div>
        </article>
      </div>
    </section>

    <section className="cn-pack-bridge">
      <span className="eyebrow">SEASON ONE · THE FIRST FLIGHT</span>
      <h2>Who will join your Nest?</h2>
      <p>The world becomes personal one Guardian at a time. Meet your next teammate through the Season One pack experience below.</p>
      <button data-traffic-click="choose-pack" className="cn-primary-cta" onClick={()=>scrollTo('packs')}>CHOOSE YOUR PACK <ArrowRight size={17}/></button>
    </section>
  </>;
}
