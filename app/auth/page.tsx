'use client';
import {useState} from 'react';
import Link from 'next/link';
import {createAuthClient} from '@neondatabase/auth/next';
const client=createAuthClient();

export default function Auth(){
 const [mode,setMode]=useState<'signin'|'signup'>('signin');
 const [name,setName]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [otp,setOtp]=useState('');
 const [ownerVerify,setOwnerVerify]=useState(false);
 async function verifyOwnerEmail(send:boolean){
  if(!email){setError('Enter your NestRune owner email.');return}
  if(!send&&!/^\d{6,8}$/.test(otp)){setError('Enter the email verification code.');return}
  setBusy(true);setError('');setMessage('');
  try{
   if(send){const r=await client.emailOtp.sendVerificationOtp({email,type:'email-verification'});if(r.error){setError('Unable to send a verification code.');return}setOwnerVerify(true);setMessage('Check your email for the verification code.');return}
   const r=await client.emailOtp.verifyEmail({email,otp});if(r.error){setError('Verification failed. Check the code or request a new one.');return}
   setOtp('');setOwnerVerify(false);setMessage('Email verified. Sign in to continue.');
  }catch{setError('Verification unavailable. Please retry.')}finally{setBusy(false)}
 }

 function switchMode(next:'signin'|'signup'){
  setMode(next);setError('');setMessage('');
 }

 async function sendSetupLink(){
  if(!email){setError('Enter your email first.');return}
  setBusy(true);setError('');setMessage('');
  try{
   const r=await client.requestPasswordReset({
    email,
    redirectTo:window.location.origin+'/auth/reset'
   });
   if(r.error)setError(r.error.message||'Could not send the password setup email.');
   else setMessage('Check your email for the secure NestRune password setup link.')
  }catch{
   setError('Could not send the password setup email. Please retry.')
  }finally{setBusy(false)}
 }

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setMessage('');
  try{
   if(mode==='signup'){
    const r=await client.signUp.email({name:name.trim()||'Collector',email,password});
    if(r.error){setError(r.error.message||'Could not create your beta account.');return}
    window.location.assign('/#My%20Nest');
    return
   }
   const r=await client.signIn.email({email,password});
   if(r.error)setError(r.error.message||'Could not sign in');
   else {
    const next=new URLSearchParams(window.location.search).get('next');
    // Strict allowlist: no arbitrary redirect URLs or changes to ordinary sign-in.
    window.location.assign(next==='/admin/nest-mind-commerce'?next:'/#My%20Nest')
   }
  }catch{
   setError(mode==='signup'?'Could not create your beta account. Please retry.':'Could not sign in. Please retry.')
  }finally{setBusy(false)}
 }

 return <main className="shell" style={{maxWidth:520,paddingTop:80}}>
  <Link className="brand" href="/">✧ NestRune</Link>
  <h1 className="page-title">{mode==='signup'?'Join the First Flight.':'Welcome to your nest.'}</h1>
  <p>{mode==='signup'?'Create a free beta account to save Guardians, open beta packs, and keep Rune Dungeon progress across devices.':'Sign in to continue building your NestRune collection and progression.'}</p>

  <div className="panel" style={{display:'flex',gap:8,flexDirection:'row',padding:8,marginBottom:16}}>
   <button type="button" className={mode==='signin'?'gold':'outline'} style={{flex:1}} onClick={()=>switchMode('signin')} disabled={busy}>Sign in</button>
   <button type="button" className={mode==='signup'?'gold':'outline'} style={{flex:1}} onClick={()=>switchMode('signup')} disabled={busy}>Create beta account</button>
  </div>

  <form className="panel" onSubmit={submit}>
   {mode==='signup'&&<label>Display name<input type="text" autoComplete="name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>}
   <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label>Password<input type="password" minLength={8} autoComplete={mode==='signup'?'new-password':'current-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
   {mode==='signup'&&<small>Use at least 8 characters. Beta accounts are free; paid packs remain disabled during launch testing.</small>}
   {error&&<p role="alert">{error}</p>}
   {message&&<p role="status">{message}</p>}
   <button className="gold" disabled={busy}>{busy?(mode==='signup'?'Creating account…':'Signing in…'):(mode==='signup'?'Create free beta account':'Sign in')}</button>
   {mode==='signin'&&<><button type="button" className="outline" disabled={busy} onClick={sendSetupLink}>Set or reset password by email</button><button type="button" className="outline" disabled={busy} onClick={()=>void verifyOwnerEmail(true)}>Verify owner email</button>{ownerVerify&&<><label>Email verification code<input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={e=>setOtp(e.target.value)}/></label><button type="button" className="outline" disabled={busy} onClick={()=>void verifyOwnerEmail(false)}>Confirm code</button></>}</>}
  </form>
  <p><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
 </main>
}
