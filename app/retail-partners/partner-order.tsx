'use client';
import {useRef,useState} from 'react';
import {retailMarketReference,marketReferenceDate,marketSnapshotAt} from '@/lib/public-market-references';
import {retailCatalog} from '@/lib/retail-catalog';
import {retailProductPhotos} from '@/lib/retail-product-photos';

const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const games=[{name:'All',label:'All products',count:retailCatalog.length},{name:'Pokémon',label:'Pokémon',count:retailCatalog.filter(p=>p.game==='Pokémon').length},{name:'One Piece',label:'One Piece',count:retailCatalog.filter(p=>p.game==='One Piece').length}] as const;
function ProductPhoto({sku,name}:{sku:string;name:string}){
 const [failed,setFailed]=useState(false);
 const src=retailProductPhotos[sku];
 if(!src||failed)return null;
 return <a href={src} target="_blank" rel="noopener noreferrer" aria-label={'Enlarge photo of '+name} className="nr-retail-photo">
  <img src={src} alt={name} loading="lazy" decoding="async" onError={()=>setFailed(true)}/>
 </a>;
}

export default function PartnerOrder(){
 const [search,setSearch]=useState(''),[game,setGame]=useState<(typeof games)[number]['name']>('All'),[language,setLanguage]=useState('All'),[selectedOnly,setSelectedOnly]=useState(false),[qty,setQty]=useState<Record<string,number>>({}),[name,setName]=useState(''),[business,setBusiness]=useState(''),[email,setEmail]=useState(''),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[receipt,setReceipt]=useState('');
 const pending=useRef<{payload:string;requestId:string}|null>(null);
 const submitting=useRef(false);
 const locked=busy||!!receipt;
 const visible=retailCatalog.filter(p=>(game==='All'||p.game===game)&&(language==='All'||p.language===language)&&(!selectedOnly||qty[p.sku]>0)&&[p.sku,p.name,p.format,p.language].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const selected=retailCatalog.filter(p=>qty[p.sku]>0);
 const total=selected.reduce((sum,p)=>sum+(p.dealerCents??0)*qty[p.sku],0);
 const quoteCount=selected.filter(p=>p.dealerCents===null).length;
 const itemCount=selected.reduce((sum,p)=>sum+qty[p.sku],0);
 const languages=Array.from(new Set(retailCatalog.map(p=>p.language)));
 const clamp=(value:number)=>Math.min(99,Math.max(0,Math.floor(value||0)));
 function setQuantity(sku:string,value:number){if(!locked)setQty(old=>({...old,[sku]:clamp(value)}));}
 function adjustQuantity(sku:string,delta:number){if(!locked)setQty(old=>({...old,[sku]:clamp((old[sku]||0)+delta)}));}
 function clearFilters(){setSearch('');setGame('All');setLanguage('All');setSelectedOnly(false);}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(submitting.current||!selected.length||receipt)return;
  const payload={name:name.trim(),business:business.trim(),email:email.trim(),notes:notes.trim(),items:selected.map(p=>({sku:p.sku,quantity:qty[p.sku]}))};
  const serialized=JSON.stringify(payload);
  if(pending.current?.payload!==serialized)pending.current={payload:serialized,requestId:crypto.randomUUID()};
  submitting.current=true;
  setBusy(true);setStatus('');
  try{
   const r=await fetch('/api/retail-partners',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,requestId:pending.current.requestId})});
   const d=await r.json();
   if(!r.ok)throw Error(d.error||'Request could not be submitted');
   if(typeof d.code!=='string')throw Error('Confirmation was not received. Retry this same request.');
   setReceipt(d.code);
   setStatus('Request received. Save your reference: '+d.code+'. We will confirm stock, final pricing, GET and any special-order freight before payment.');
  }catch(err){setStatus(err instanceof Error?err.message:'Unable to submit. Please retry this same request.')}
  finally{submitting.current=false;setBusy(false)}
 }
 function startAnother(){
  pending.current=null;setQty({});setNotes('');setReceipt('');setStatus('');setSelectedOnly(false);
 }
 return <>
  <section id="retail-catalog" className="nr-retail-catalog" aria-labelledby="retail-catalog-title">
   <div className="nr-retail-section-head">
    <div><span className="nr-retail-kicker">THE DEALER COLLECTION</span><h2 id="retail-catalog-title">Explore the catalog</h2><p>73 sealed products · Pokémon & One Piece</p></div>
    <a href="#partner-order" className="nr-retail-outline-button">Review request <span className="nr-retail-count">{itemCount}</span></a>
   </div>
   <div className="nr-retail-notice"><span aria-hidden="true">◇</span><p><strong>Quote first, payment later.</strong> Estimates do not guarantee availability. No payment is taken here. No added shipping on in-stock local orders; special-order freight disclosed before approval.</p></div>
   <div className="nr-retail-filters">
    <div className="nr-retail-filter-tabs" role="group" aria-label="Filter by game">
     {games.map(g=><button key={g.name} type="button" aria-pressed={game===g.name} onClick={()=>setGame(g.name)} className={game===g.name?'nr-retail-tab nr-retail-tab-active':'nr-retail-tab'}><span>{g.label}</span><small>{g.count}</small></button>)}
    </div>
    <div className="nr-retail-filter-row">
     <label className="nr-retail-search"><span>Search catalog</span><div className="nr-retail-search-field"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Product name or code"/></div></label>
     <label className="nr-retail-language"><span>Language</span><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="All">All languages</option>{languages.map(l=><option key={l}>{l}</option>)}</select></label>
    </div>
    <div className="nr-retail-results"><span aria-live="polite"><strong>{visible.length}</strong> products <span className="nr-retail-date"> · Nov 23, 2026</span></span><button type="button" className="nr-retail-text-button" aria-pressed={selectedOnly} onClick={()=>setSelectedOnly(v=>!v)}>{selectedOnly?'Show all':'Selected only'} ({selected.length})</button></div>
   </div>
   {visible.length===0&&<div className="nr-retail-empty"><span aria-hidden="true">✧</span><h3>No matching products</h3><p>Try another name, product code or filter.</p><button type="button" className="nr-retail-outline-button" onClick={clearFilters}>Clear filters</button></div>}
   <div className="nr-retail-grid">
    {visible.map(p=>{
     const quantity=qty[p.sku]||0;
     const market=retailMarketReference(p);
     return <article key={p.sku} className={'nr-retail-card '+(p.game==='Pokémon'?'nr-retail-pokemon':'nr-retail-onepiece')+(quantity?' nr-retail-card-selected':'')}>
      <div className="nr-retail-card-top"><span className="nr-retail-game"><span aria-hidden="true"/>{p.game}</span><small>{p.sku}</small></div>
      <ProductPhoto sku={p.sku} name={p.name+' · '+p.language+' · '+p.format}/>
      <div className="nr-retail-card-title"><span className="nr-retail-language-tag">{p.language}</span><h3>{p.name}</h3><p>{p.format}</p></div>
      <div className="nr-retail-prices">
       <span className="nr-retail-price-label">Est. dealer</span>
       <strong className={'nr-retail-price'+(p.dealerCents===null?' nr-retail-quote-price':'')}>{p.dealerCents===null?'Request quote':money(p.dealerCents)}</strong>
       <div className="nr-retail-price-line"><span>Suggested HI shelf</span><b>{money(p.shelfCents)}</b></div>
       {market&&<div className="nr-retail-market-reference"><div className="nr-retail-price-line"><span>Dated market reference</span><b>{money(market.cents)}</b></div><div><a href={'https://www.tcgplayer.com/product/'+market.productId} target="_blank" rel="noopener noreferrer">TCGplayer ↗</a> · <a href={market.sourceUrl} target="_blank" rel="noopener noreferrer">TCGCSV data ↗</a></div><time dateTime={marketSnapshotAt}>{marketReferenceDate()}</time><small>Reference only · not a quote</small></div>}
       {p.dealerCents!==null&&<div className="nr-retail-price-line nr-retail-profit"><span>Potential gross profit</span><b>{money(p.shelfCents-p.dealerCents)}</b></div>}
      </div>
      <div className="nr-retail-quantity"><label htmlFor={'qty-'+p.sku}>Quantity {quantity>0&&<span>· selected</span>}</label><div className="nr-retail-stepper"><button type="button" aria-label={'Decrease quantity '+p.sku} disabled={locked||quantity===0} onClick={()=>adjustQuantity(p.sku,-1)}>−</button><input id={'qty-'+p.sku} aria-label={'Quantity '+p.sku} type="number" inputMode="numeric" min={0} max={99} step={1} disabled={locked} value={quantity} onChange={e=>setQuantity(p.sku,Number(e.target.value))}/><button type="button" aria-label={'Increase quantity '+p.sku} disabled={locked||quantity>=99} onClick={()=>adjustQuantity(p.sku,1)}>+</button></div></div>
     </article>;
    })}
   </div>
   <p className="nr-retail-catalog-foot">Catalog dated November 23, 2026 · All amounts USD · GET excluded. Suggested shelf prices are resale guidance, not guaranteed sale prices. Photos show reference packaging, not confirmed in-hand stock; pack artwork may vary.</p>
  </section>
  <section id="partner-order" className="nr-retail-order" aria-labelledby="retail-order-title">
   <div className="nr-retail-section-head"><div><span className="nr-retail-kicker">YOUR ORDER</span><h2 id="retail-order-title">Review your order request</h2><p>Confirm selections and send us your business details.</p></div><a className="nr-retail-text-button" href="#retail-catalog">Back to catalog ↑</a></div>
   <div className="nr-retail-order-layout">
    <div className="nr-retail-order-summary">
     <div className="nr-retail-summary-title"><h3>Selected inventory</h3><span>{itemCount} units</span></div>
     {selected.length?<ul className="nr-retail-selected-list">{selected.map(p=><li key={p.sku}><div><small>{p.sku} · {p.language}</small><strong>{p.name}</strong><span>{p.format} × {qty[p.sku]}</span></div><div className="nr-retail-selected-right"><b>{p.dealerCents===null?'Quote':money(p.dealerCents*qty[p.sku])}</b><button type="button" aria-label={'Remove '+p.sku} disabled={locked} onClick={()=>setQuantity(p.sku,0)}>Remove</button></div></li>)}</ul>:<div className="nr-retail-empty-summary"><span aria-hidden="true">◇</span><p>Select products above to start your request.</p></div>}
     <div className="nr-retail-subtotal"><span>Estimated subtotal</span><strong>{money(total)}</strong>{quoteCount>0&&<p>+ {quoteCount} quote-only product(s)</p>}<small>Before GET and any special-order freight.</small></div>
    </div>
    <form onSubmit={submit} className="nr-retail-order-form">
     <h3>Business details</h3>
     <label>Contact name<input required minLength={2} maxLength={80} autoComplete="name" disabled={locked} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>
     <label>Business name<input required minLength={2} maxLength={120} autoComplete="organization" disabled={locked} value={business} onChange={e=>setBusiness(e.target.value)} placeholder="Store or company name"/></label>
     <label>Email<input type="email" required maxLength={254} autoComplete="email" disabled={locked} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@yourbusiness.com"/></label>
     <label>Pickup/delivery preferences or notes <span className="nr-retail-optional">Optional</span><textarea maxLength={500} disabled={locked} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Tell us how we can help"/></label>
     <button type="submit" disabled={locked||!selected.length} className="nr-retail-gold-button nr-retail-submit">{busy?'Submitting…':receipt?'Request submitted':'Submit dealer order request'} <span aria-hidden="true">{receipt?'✓':'→'}</span></button>
     <p className="nr-retail-form-note">No payment is collected when you submit this request.</p>
     <p role="status" className={status?'nr-retail-form-status '+(receipt?'nr-retail-success':'nr-retail-error'):'nr-retail-status-empty'}>{status}</p>
     {receipt&&<button type="button" onClick={startAnother} className="nr-retail-outline-button">Start another request</button>}
    </form>
   </div>
   <div className="nr-retail-contact"><div><span className="nr-retail-kicker">LET'S CONNECT</span><h3>Questions about your order?</h3><p>Reach out directly to NestRune for availability and fulfillment.</p></div><div><a href="mailto:cardnestsupport@gmail.com" className="nr-retail-outline-button">Email NestRune ↗</a><a href="tel:+19498786264" className="nr-retail-text-button">(949) 878-6264</a></div></div>
  </section>
  {itemCount>0&&!receipt&&<div className="nr-retail-cart-dock"><div className="nr-retail-cart-inner"><div><span>{selected.length} selected · {itemCount} units</span><strong>{money(total)}{quoteCount>0&&<small> + quotes</small>}</strong></div><a className="nr-retail-gold-button" href="#partner-order">Review request <span aria-hidden="true">→</span></a></div></div>}
 </>;
}
