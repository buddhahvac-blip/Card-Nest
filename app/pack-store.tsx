'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {ArrowRight,Leaf,Gem,Shield,Crown} from 'lucide-react';
import {storefrontPacks,paidStorefrontPacks,checkoutRequest,freePoolCount,type PackCatalog} from '@/lib/pack-store';
import {freePackAction,type FreePackClaim} from '@/lib/free-pack';
import PackArtwork from './pack-artwork';
import {paidPackContents} from '@/lib/paid-guardian-packs';
const icons={hatchling:Leaf,nest:Gem,guardian:Shield,royal:Crown};

export default function PackStore({busy,onPreview,onFree,onOpen,onReplay,signedIn,accountReady,claims}:{busy:boolean;onPreview:(pack:string)=>void;onFree:(pack:string)=>void;onOpen:(id:string)=>void;onReplay:(opening:NonNullable<FreePackClaim['opening']>)=>void;signedIn:boolean;accountReady:boolean;claims:FreePackClaim[]}){
 const [store,setStore]=useState<PackCatalog|null>(null),[error,setError]=useState(''),[pending,setPending]=useState<string|null>(null),[loadFailed,setLoadFailed]=useState(false);
 const claimState=claims.map(c=>c.pack+':'+c.status).join('|');
 const [guestReturned,setGuestReturned]=useState(false);
 useEffect(()=>{if(new URLSearchParams(window.location.search).get('checkout')==='guest-returned'){sessionStorage.removeItem('checkout:guest:paid-hatchling-v1');setGuestReturned(true)}},[]);
 useEffect(()=>{const controller=new AbortController();fetch('/api/catalog',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Availability unavailable');return r.json()}).then(d=>{if(!Array.isArray(d.packs)||!Array.isArray(d.cards))throw Error('Invalid catalog');setStore(d)}).catch(e=>{if(e.name!=='AbortError')setLoadFailed(true)});return()=>controller.abort()},[claimState]);
 const packs=storefrontPacks(store),paidPacks=paidStorefrontPacks(store),poolCount=freePoolCount(store);
 async function buy(id:string,guest=false){
  if(!paidPacks.find(p=>p.id===id)?.canCheckout||pending||(guest?(!store?.guestCheckout||id!=='paid-hatchling-v1'):(!signedIn||!accountReady)))return;
  setPending(id);setError('');
  const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),30000);
  try{
   const storageKey=(guest?'checkout:guest:':'checkout:')+id;
   let key=sessionStorage.getItem(storageKey);if(!key){key=crypto.randomUUID();sessionStorage.setItem(storageKey,key)}
   const r=await fetch('/api/checkout',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({...checkoutRequest(id,key),...(guest?{guest:true}:{})})});const d=await r.json().catch(()=>null);if(!d)throw Error('Checkout service did not respond correctly. Please retry.');
   if(!r.ok){if(r.status===409)sessionStorage.removeItem(storageKey);throw Error(d.error||'Checkout is unavailable. Please try again.')}
   const url=new URL(d.url);if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com')throw Error('Checkout destination could not be verified.');window.location.assign(url.href);
  }catch(e){setError(controller.signal.aborted?'Checkout timed out. Please retry; your existing order will be reused.':e instanceof Error?e.message:'Checkout is unavailable.')}finally{window.clearTimeout(timer);setPending(null)}
 }
 return <section id="packs" className="integrated-pack-store" aria-labelledby="pack-store-title">
  <div className="pack-store-heading"><span className="eyebrow">SEASON ONE · THE FIRST FLIGHT</span><h1 id="pack-store-title">A World Worth Collecting.</h1><p>Choose your pack. Meet a new friend. Find your place in the Garden of Lands.</p><span className="store-beta-state">{store?.paymentsEnabled?store.paymentMode==='live'?'Secure digital pack checkout':'Test checkout only — no real purchases':poolCount?`${poolCount} eligible Guardians in the free beta pool`:'Founding Flight beta · free availability shown below'}</span></div>
  <div className="panel" style={{margin:"0 20px 20px",textAlign:"center"}}><h2>Your first flight starts here.</h2><p>Choose an available free pack, reveal your Guardians, and keep them in My Nest. No payment details required.</p>{!accountReady?<p role="status">Checking your account…</p>:!signedIn?<div className="actions" style={{justifyContent:"center"}}>{store?.publicSignupsEnabled&&<Link className="gold" href="/auth?mode=signup&next=packs">Create free account</Link>}<Link className="outline" href="/auth?next=packs">Sign in</Link></div>:<p>Already signed in. Your claimed packs are marked below.</p>}{store&&!store.publicSignupsEnabled&&!signedIn&&<p>New account registration is currently paused. Animation previews are still available.</p>}</div><PackArtwork hero/>
  <div className="store-garden-title"><span>✧</span> GARDEN OF LANDS <span>✧</span></div>
  <div className="store-product-grid">{packs.map(p=>{const Icon=icons[p.id as keyof typeof icons];const claim=claims.find(c=>c.pack===p.id);const next=freePackAction({claim,available:p.freeAvailable,signedIn,signupsEnabled:!!store?.publicSignupsEnabled});return <article key={p.id} data-pack-id={p.id} className={`store-product store-${p.id}`}>
   <div className="store-mobile-art"><PackArtwork packId={p.id}/></div><div className="store-product-body"><div className="store-pack-icon"><Icon size={25}/></div><span className="store-pack-tag">{p.tag}</span><h2>{p.name}</h2><p className="store-pack-description">{p.description}</p><dl><div><dt>Cards per pack</dt><dd>{p.count}</dd></div><div><dt>{p.rarityLabel}</dt><dd>{p.rarities}</dd></div></dl>
   {p.freeAvailable||claim?.opening?<p className="store-price">Free beta</p>:p.price?<p className="store-price">{p.price}{p.mode==='test'?' · test mode':''}</p>:<p className="store-price muted">Pricing available at launch</p>}
   {!accountReady?<button className="store-buy" disabled>CHECKING ACCOUNT…</button>:next==='replay'&&claim?.opening?<button className="store-buy" disabled={busy||!!pending} onClick={()=>onReplay(claim.opening!)}>REPLAY SAVED PACK <ArrowRight size={18}/></button>:next==='open'&&claim?<button className="store-buy" disabled={busy||!!pending} onClick={()=>onOpen(claim.entitlementId)}>OPEN YOUR SAVED PACK <ArrowRight size={18}/></button>:next==='claim'?<button className="store-buy" disabled={busy||!!pending} onClick={()=>onFree(p.id)}>CLAIM FREE PACK <ArrowRight size={18}/></button>:next==='signup'||next==='signin'?<Link className="store-buy" href={next==='signup'?'/auth?mode=signup&next=packs':'/auth?next=packs'}>{next==='signup'?'JOIN TO CLAIM FREE PACK':'SIGN IN TO CLAIM'} <ArrowRight size={18}/></Link>:p.canCheckout?null:<button className="store-buy" disabled>FREE OPENING UNAVAILABLE</button>}
   
   <button className="store-preview" disabled={busy||!!pending} onClick={()=>onPreview(p.id)} aria-label={`Preview ${p.name} opening`}>Preview Pack Opening <span>· {p.previewCount} {p.previewCount===1?'card':'cards'}</span></button>
   {claim?.opening&&<p className="store-free-note">Claimed · saved in My Nest. Replays never award extra copies.</p>}
   {next==='unavailable'&&!claim?.opening&&!p.canCheckout&&<p className="store-free-note">{store?'Saved beta opening currently unavailable.':'Checking free beta availability…'}</p>}
  </div></article>})}</div>
  {error&&<p role="alert" className="notice error">{error} <Link href="/auth">Sign in</Link></p>}{loadFailed&&<p role="status">Pack availability could not be loaded. Purchases and saved openings are paused; animation previews remain available.</p>}
  <p className="store-disclosure">Digital cards only. The Founding Flight beta pull pool expands as eligible Guardians are published. Each available pack can be claimed once per account in the current beta release. Animation previews do not award cards. Available free beta openings require sign-in and save eligible pulls to My Nest; limits apply. Crowdfunding supporter rewards are kept separate from randomized pulls while commercial launch safeguards are completed.</p>
  {store?.commonSupply?.capActive&&<p className="store-disclosure">Founding Common beta supply: {store.commonSupply.remaining.toLocaleString()} of {store.commonSupply.commonPullCap.toLocaleString()} awards remain.</p>}
  <section className="panel" style={{margin:'24px 20px',padding:20}} aria-labelledby="paid-guardian-title">
   <div className="eyebrow">OPTIONAL DIGITAL COLLECTIONS · PREVIEW</div>
   <h2 id="paid-guardian-title">Discover more Guardians.</h2>
   {store?.guestCheckout&&<p className="notice" role="status">Sandbox only: guest checkout requires no NestRune account. Test orders are saved to an isolated QA record, not your personal My Nest.</p>}
   {guestReturned&&store?.guestCheckout&&<p className="notice" role="status">Returned from Stripe test checkout. Payment and delivery will be verified against the QA database.</p>}
   {error&&<p role="alert" className="notice error">{error}</p>}
   <p>Keep earning free rewards by playing Rune Dungeons, or choose a fixed collection of Guardians. Every card is disclosed before purchase. Proposed prices and contents are subject to release approval.</p>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,230px),1fr))',gap:14}}>
    {paidPacks.map(p=><article key={p.id} className="panel" style={{padding:16,minWidth:0,background:'#102d32',display:'flex',flexDirection:'column',alignItems:'stretch'}}>
     <div style={{maxWidth:145,margin:'0 auto'}}><PackArtwork packId={p.artPack}/></div>
     <div className="eyebrow">{p.tag}</div><h3>{p.name}</h3>
     <p className="store-price">{new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(p.priceCents/100)}</p>
     <p style={{fontSize:12,marginTop:4}}>Applicable tax included</p><p>{p.cards.length} digital {p.cards.length===1?'Guardian':'Guardians'} · fixed contents</p>
     <ul style={{paddingLeft:18,fontSize:13,lineHeight:1.7}}>{paidPackContents(p).map(card=><li key={card.id}>{card.name} · {card.rarity}</li>)}</ul>
     <div style={{marginTop:'auto',paddingTop:16}}>{p.canCheckout&&store?.guestCheckout&&p.id==='paid-hatchling-v1'?<button type="button" className="gold" disabled={busy||!!pending} style={{width:'100%',minHeight:44}} onClick={()=>buy(p.id,true)}>{pending===p.id?'Opening checkout…':'Guest test checkout · $0.99'}</button>:p.canCheckout&&accountReady&&signedIn?<button type="button" className="gold" disabled={busy||!!pending} style={{width:'100%',minHeight:44}} onClick={()=>buy(p.id)}>{pending===p.id?'Opening checkout…':'Test checkout · no real charge'}</button>:p.canCheckout&&accountReady?<Link className="outline" href="/auth?next=packs">Sign in for test checkout</Link>:<button className="outline" disabled style={{width:'100%',minHeight:44}}>Coming soon · purchases off</button>}</div>
    </article>)}
   </div><p className="store-disclosure">No payment required to play. Digital collectibles only, no cash redemption or promised resale value.</p>
  </section>
  <div className="store-policy-links"><Link href="/terms">Terms</Link><Link href="/refunds">Refund information</Link><Link href="/support">Support</Link></div>
 </section>;
}
