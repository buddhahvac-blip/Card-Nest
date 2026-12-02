'use client';
import {useRef,useState} from 'react';
import {retailCatalog} from '@/lib/retail-catalog';

const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const field={width:'100%',minHeight:44,padding:10,border:'1px solid #776344',borderRadius:8,background:'#151b29',color:'#fff',boxSizing:'border-box'} as const;
// Add only verified, exact-SKU photographs here after the actual asset is uploaded.
// Unmapped products intentionally render without a photo, not a broken image.
const verifiedPhotos:Partial<Record<string,string>>={};
function ProductPhoto({sku,name}:{sku:string;name:string}){
 const [failed,setFailed]=useState(false);
 const src=verifiedPhotos[sku];
 if(!src||failed)return null;
 return <a href={src} target="_blank" rel="noopener noreferrer" aria-label={'Enlarge photo of '+name} style={{display:'block',height:190,background:'#f7f5ef',borderRadius:9,marginBottom:12,overflow:'hidden'}}>
  <img src={src} alt={name} loading="lazy" decoding="async" onError={()=>setFailed(true)} style={{display:'block',width:'100%',height:'100%',objectFit:'contain',padding:10,boxSizing:'border-box'}}/>
 </a>;
}

export default function PartnerOrder(){
 const [search,setSearch]=useState(''),[game,setGame]=useState('All'),[qty,setQty]=useState<Record<string,number>>({}),[name,setName]=useState(''),[business,setBusiness]=useState(''),[email,setEmail]=useState(''),[notes,setNotes]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[receipt,setReceipt]=useState('');
 const pending=useRef<{payload:string;requestId:string}|null>(null);
 const submitting=useRef(false);
 const locked=busy||!!receipt;
 const visible=retailCatalog.filter(p=>(game==='All'||p.game===game)&&[p.sku,p.name,p.format,p.language].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const selected=retailCatalog.filter(p=>qty[p.sku]>0);
 const total=selected.reduce((sum,p)=>sum+(p.dealerCents??0)*qty[p.sku],0);
 const quoteCount=selected.filter(p=>p.dealerCents===null).length;
 const itemCount=selected.reduce((sum,p)=>sum+qty[p.sku],0);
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
  pending.current=null;setQty({});setNotes('');setReceipt('');setStatus('');
 }
 return <>
  <p>Choose sealed products and quantities to submit a dealer order request directly to NestRune. No payment is taken here. Estimates do not guarantee availability. No added shipping on in-stock local orders; special-order freight disclosed before approval.</p>
  <p>Catalog dated November 23, 2026 · all amounts USD · GET excluded.</p>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:10,margin:'20px 0'}}>
   <label>Search catalog<input style={field} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or product code"/></label>
   <label>Game<select style={field} value={game} onChange={e=>setGame(e.target.value)}><option>All</option><option>Pokémon</option><option>One Piece</option></select></label>
  </div>
  <p>{visible.length} products · {selected.length} selected · {itemCount} units · <a href="#partner-order" style={{color:'#edc781'}}>Review request ↓</a></p>
  {visible.length===0&&<p>No matching products. Try another name or product code.</p>}
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:12}}>
   {visible.map(p=><article key={p.sku} style={{border:'1px solid #776344',borderRadius:12,padding:16,background:'#151b29',display:'flex',flexDirection:'column'}}>
    <ProductPhoto sku={p.sku} name={p.name+' · '+p.language+' · '+p.format}/>
    <small>{p.sku} · {p.game} · {p.language}</small>
    <h2 style={{fontSize:20,margin:'8px 0'}}>{p.name}</h2><p>{p.format}</p>
    <p>Est. dealer: <strong>{p.dealerCents===null?'Request quote':money(p.dealerCents)}</strong><br/>Suggested HI shelf: {money(p.shelfCents)}{p.dealerCents!==null&&<><br/>Potential gross profit: {money(p.shelfCents-p.dealerCents)}</>}</p>
    <label style={{marginTop:'auto'}}>Quantity <input aria-label={'Quantity '+p.sku} style={field} type="number" min={0} max={99} step={1} disabled={locked} value={qty[p.sku]||0} onChange={e=>setQty(old=>({...old,[p.sku]:Math.min(99,Math.max(0,Math.floor(Number(e.target.value)||0)))}))}/></label>
   </article>)}
  </div>
  <section id="partner-order" style={{marginTop:28,padding:16,border:'1px solid #776344',borderRadius:12}}>
   <h2>Review your order request</h2>
   {selected.length?<ul>{selected.map(p=><li key={p.sku}>{p.sku} · {p.name} × {qty[p.sku]} <button type="button" disabled={locked} onClick={()=>setQty(old=>({...old,[p.sku]:0}))}>Remove</button></li>)}</ul>:<p>Select products above to start.</p>}
   <p>Estimated subtotal: <strong>{money(total)}</strong>{quoteCount>0&&' + '+quoteCount+' quote-only product(s)'} (before GET and special-order freight).</p>
   <form onSubmit={submit} style={{display:'grid',gap:12}}>
    <label>Contact name<input style={field} required minLength={2} maxLength={80} autoComplete="name" disabled={locked} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Business name<input style={field} required minLength={2} maxLength={120} autoComplete="organization" disabled={locked} value={business} onChange={e=>setBusiness(e.target.value)}/></label>
    <label>Email<input style={field} type="email" required maxLength={254} autoComplete="email" disabled={locked} value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label>Pickup/delivery preferences or notes<textarea style={field} maxLength={500} disabled={locked} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    <button type="submit" disabled={locked||!selected.length} style={{minHeight:48,background:'#edc781',color:'#161a23',borderRadius:8,fontWeight:700}}>{busy?'Submitting…':receipt?'Request submitted':'Submit dealer order request'}</button>
    <p role="status">{status}</p>
    {receipt&&<button type="button" onClick={startAnother} style={{minHeight:44,border:'1px solid #edc781',borderRadius:8,color:'#edc781',background:'transparent'}}>Start another request</button>}
   </form>
   <p>Questions? <a style={{color:'#edc781'}} href="mailto:cardnestsupport@gmail.com">Email NestRune</a> · <a style={{color:'#edc781'}} href="tel:+19498786264">(949) 878-6264</a></p>
  </section>
 </>;
}
