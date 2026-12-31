'use client';
import {useEffect,useMemo,useRef,useState} from 'react';

const pokemonDefaults=['30th Anniversary ETB','30th Anniversary ETB bundle','Destined Rivals','Prismatic Evolutions','Surging Sparks','Graded cards and singles','Other Pokémon product'];

export default function OrderRequest({catalogOptions=[],game='pokemon'}:{catalogOptions?:string[],game?:'pokemon'|'one-piece'}){
  const label=game==='pokemon'?'Pokémon':'One Piece';
  const defaults=game==='pokemon'?pokemonDefaults:['Other One Piece product'];
  const productOptions=useMemo(()=>Array.from(new Set([...catalogOptions,...defaults])),[catalogOptions,game]);
  const [product,setProduct]=useState(productOptions[0]);
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [phone,setPhone]=useState('');
  const [quantity,setQuantity]=useState(1);
  const [zip,setZip]=useState('');
  const [notes,setNotes]=useState('');
  const [website,setWebsite]=useState('');
  const [sending,setSending]=useState(false);
  const [message,setMessage]=useState('');
  const [success,setSuccess]=useState(false);
  const pending=useRef<{signature:string,id:string}|null>(null);
  const inFlight=useRef(false);

  useEffect(()=>{
    function selectProduct(e:MouseEvent){
      if(!(e.target instanceof Element))return;
      const anchor=e.target.closest<HTMLAnchorElement>('a[data-shop-select]');
      const selected=anchor?.dataset.shopSelect;
      if(!inFlight.current&&selected&&productOptions.includes(selected)&&selected!==product){setProduct(selected);setMessage('');setSuccess(false);}
    }
    document.addEventListener('click',selectProduct);
    return ()=>document.removeEventListener('click',selectProduct);
  },[productOptions,product]);

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(inFlight.current||success)return;
    inFlight.current=true;setSending(true);setMessage('');setSuccess(false);
    try{
      if(!/^\d{5}$/.test(zip))throw Error('Enter a valid five-digit US shipping ZIP code.');
      const cleanPhone=phone.trim();
      const phoneDigits=cleanPhone.replace(/[^0-9]/g,'');
      if(!/^\+?[0-9(). -]+$/.test(cleanPhone)||phoneDigits.length<7||phoneDigits.length>15)throw Error('Enter a valid contact phone number, including the country code if needed.');
      const payload={name,email,phone:cleanPhone,game,product,quantity,zip,notes,website};
      const signature=JSON.stringify(payload);
      if(!pending.current||pending.current.signature!==signature)pending.current={signature,id:crypto.randomUUID()};
      const response=await fetch('/api/shop/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,requestId:pending.current.id})});
      const data=await response.json();
      if(!response.ok)throw Error(data.error||'The request could not be submitted.');
      setSuccess(true);setMessage(`Request received. Reference ${data.code}. We will confirm pricing, shipping and actual availability before any payment.`);
      window.dispatchEvent(new CustomEvent('nestrune:collector-order-request',{detail:{game,product}}));
    }catch(error){setMessage(error instanceof Error?error.message:'Please try again.')}finally{inFlight.current=false;setSending(false)}
  }

  return <section id='request-order' className='ns-request' aria-label={label+' product purchase request'}>
    <div><span className='ns-request-kicker'>READY TO ORDER?</span><h2>Request a confirmed purchase quote</h2>
      <p>Choose a product and tell us where to ship it. We'll confirm authentic availability, total price, shipping and written terms before you pay. For mix-and-match bundles, add the other products in the notes.</p>
    </div>
    <form onSubmit={submit}><fieldset disabled={sending||success} style={{border:0,padding:0,margin:0,minWidth:0,display:'grid',gap:11}}>
      <label>Choose product<select value={product} onChange={e=>setProduct(e.target.value)}>{productOptions.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Full name<input required minLength={2} maxLength={80} autoComplete='name' value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>Email for your quote<input required type='email' maxLength={254} autoComplete='email' value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Phone number for your quote<input required type='tel' minLength={7} maxLength={40} autoComplete='tel' value={phone} onChange={e=>setPhone(e.target.value)}/></label>
      <div className='ns-request-row'><label>Quantity<input required type='number' min={1} max={99} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label>
      <label>US shipping ZIP<input required inputMode='numeric' autoComplete='postal-code' pattern='[0-9]{5}' placeholder='96740' value={zip} onChange={e=>setZip(e.target.value)}/></label></div>
      <label>Other product codes, quantities, mix-and-match or requests (optional)<textarea maxLength={500} rows={3} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      <label className='ns-honeypot' aria-hidden='true'>Website<input tabIndex={-1} autoComplete='off' value={website} onChange={e=>setWebsite(e.target.value)}/></label>
      <p className='ns-request-terms'>We use your email and phone number to contact you about this quote request, not for marketing. Submitting is an inquiry, not a reservation or completed sale. No card details or full shipping address are collected here. See our <a href='/privacy'>privacy notice</a>.</p></fieldset>
      <button type='submit' disabled={sending||success}>{sending?'Sending request…':success?'REQUEST RECEIVED ✓':'SEND PURCHASE REQUEST →'}</button>{success&&<button type='button' onClick={()=>{pending.current=null;setSuccess(false);setMessage('');setNotes('')}}>Start another request</button>}
      {message&&<p className={success?'ns-request-confirm':'ns-request-error'} role='status'>{message}</p>}
    </form>
    <style>{`
      .ns-request{scroll-margin-top:24px;margin:26px 0 30px;padding:26px;border:1px solid #ad8950;border-radius:20px;background:linear-gradient(120deg,#fff9e8,#e9f8f4);color:#173b40;display:grid;grid-template-columns:.82fr 1.18fr;gap:24px}
      .ns-request-kicker{font-size:11px;letter-spacing:2px;color:#866324}.ns-request h2{font-size:26px;line-height:1.12}.ns-request p{color:#284b52;line-height:1.6}
      .ns-request form{display:grid;gap:11px}.ns-request label{display:grid;gap:6px;font-size:12px;color:#4a5438;font-weight:700}
      .ns-request input,.ns-request textarea,.ns-request select{border:1px solid #65718e;border-radius:9px;padding:12px;width:100%;font:inherit;font-size:15px;color:#173b40;background:#fff;min-width:0}
      .ns-request option{background:#fff}.ns-request-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ns-honeypot{position:absolute;left:-9999px;opacity:0;pointer-events:none}
      .ns-request .ns-request-terms{font-size:12px;margin:0}.ns-request button{border:0;border-radius:12px;background:#f2ca7b;color:#19223a;padding:14px;font-weight:900;letter-spacing:.5px;cursor:pointer}
      .ns-request button:disabled{opacity:.7;cursor:wait}.ns-request-confirm{color:#17613d!important}.ns-request-error{color:#9a2230!important}
      @media(max-width:700px){.ns-request{grid-template-columns:1fr;padding:20px}.ns-request h2{font-size:23px}}
    `}</style>
  </section>;
}
