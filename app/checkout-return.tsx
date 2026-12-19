'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';

export default function CheckoutReturn({signedIn,accountReady,onDelivered}:{signedIn:boolean;accountReady:boolean;onDelivered:()=>Promise<void>}){
 const [order,setOrder]=useState<string|null>(null);
 const [status,setStatus]=useState('Checking your payment…');
 const [attempt,setAttempt]=useState(0);
 const [checking,setChecking]=useState(false);
 const [done,setDone]=useState(false);
 useEffect(()=>{const p=new URLSearchParams(window.location.search);const fromReturn=p.get('checkout')==='returned'?p.get('order'):null;const id=fromReturn||sessionStorage.getItem('checkout:return-order');if(id&&/^[a-f0-9-]{36}$/i.test(id)){sessionStorage.setItem('checkout:return-order',id);setOrder(id)}},[]);
 useEffect(()=>{
  if(!order||!accountReady||!signedIn||done)return;
  const ctrl=new AbortController();
  let active=true;
  const verify=async()=>{
   setChecking(true);setStatus('Checking your payment…');
   try{
    const r=await fetch('/api/checkout/reconcile',{method:'POST',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:order})});
    const d=await r.json();
    if(!active)return;
    if(!r.ok)throw Error(d.error||'Could not verify this order.');
    if(d.status==='paid'){
     if(typeof d.packId==='string')sessionStorage.removeItem('checkout:'+d.packId);
     sessionStorage.removeItem('checkout:return-order');
     setStatus('Payment confirmed! Your pack is ready in My Nest.');setDone(true);
     const url=new URL(window.location.href);url.searchParams.delete('checkout');url.searchParams.delete('order');window.history.replaceState(null,'',url.href);
     await onDelivered();
    }else if(d.status==='review')setStatus('This purchase needs review. Please contact support. Do not pay again.');
    else if(d.status==='expired')setStatus('This checkout expired before payment was confirmed.');
    else setStatus('Payment is awaiting confirmation. Check again shortly; do not pay a second time.');
   }catch(e){if(active&&!ctrl.signal.aborted)setStatus(e instanceof Error?e.message:'Verification is temporarily unavailable. Please check again.')}
   finally{if(active)setChecking(false)}
  };
  void verify();
  return()=>{active=false;ctrl.abort()};
 },[order,accountReady,signedIn,attempt,done,onDelivered]);
 if(!order)return null;
 return <section className="panel" aria-label="Purchase status"><h2>Purchase status</h2><p role="status">{!accountReady?'Checking your account…':!signedIn?'Sign in to confirm your purchased pack.':status}</p>
 {!signedIn&&accountReady?<Link className="outline" href="/auth">Sign in</Link>:!done&&<button className="outline" type="button" disabled={checking||!accountReady} onClick={()=>setAttempt(a=>a+1)}>Check payment again</button>}
 {!done&&<p><Link href="/support">Get help with your purchase</Link></p>}</section>
}
