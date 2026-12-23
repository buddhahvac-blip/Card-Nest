'use client';
import {useState,type FormEvent} from 'react';
import {PackageSearch,ShieldCheck} from 'lucide-react';
import {PRODUCT_CATEGORIES,prepareProductDraft,type ProductIntake,type ProductDraft} from '@/lib/nest-mind-inventory-intake';
import styles from './pilot.module.css';
const initial:ProductIntake={sku:'',name:'',category:'Pokémon',quantity:'',unitVariableCost:'',unitPrice:'',artworkName:'',stockConfirmed:false,costsConfirmed:false,artworkConfirmed:false};
const money=(c:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
export default function InventoryQuickAdd(){
 const [entry,setEntry]=useState(initial),[rows,setRows]=useState<ProductDraft[]>([]),[photo,setPhoto]=useState<File|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[photoKey,setPhotoKey]=useState(0);
 function change<K extends keyof ProductIntake>(key:K,value:ProductIntake[K]){setNotice('');setEntry(e=>({...e,[key]:value,...(['sku','name','quantity','category'].includes(key)?{stockConfirmed:false,artworkConfirmed:false}:{}),...(['unitPrice','unitVariableCost','category','sku','name'].includes(key)?{costsConfirmed:false}:{})}))}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();setError('');setNotice('');try{const draft=prepareProductDraft({...entry,artworkName:photo?.name??'',artworkConfirmed:!!photo&&entry.artworkConfirmed},rows.map(r=>r.sku));setRows(r=>[...r,draft]);setEntry(initial);setPhoto(null);setPhotoKey(k=>k+1);setNotice('Draft added. No storefront changes made.')}catch(err){setError(err instanceof Error?err.message:'Draft could not be created.')} }
 async function copy(){try{await navigator.clipboard.writeText(JSON.stringify({mode:'review-only',products:rows},null,2));setNotice('Draft details copied. Image files are not included.')}catch{setNotice('Copy unavailable. Review the draft details below.')}} 
 return <section className={styles.review+' '+styles.operational} aria-labelledby="inventory-quick-add">
 <div className={styles.sectionHeading}><span className={styles.sectionIcon}><PackageSearch aria-hidden="true"/></span><div><h2 id="inventory-quick-add">Inventory quick add</h2><p>Prepare physical-product listings and pricing in batches from your phone. Private drafts only.</p></div></div>
 <article className={styles.card}><form onSubmit={save}><div className={styles.fields}>
 <label>Exact SKU<input required value={entry.sku} maxLength={80} onChange={e=>change('sku',e.target.value)}/></label>
 <label>Product name / set / language / grade<input required value={entry.name} maxLength={180} onChange={e=>change('name',e.target.value)}/></label>
 <label>Category<select value={entry.category} onChange={e=>change('category',e.target.value)}>{PRODUCT_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Quantity available<input required inputMode="numeric" value={entry.quantity} onChange={e=>change('quantity',e.target.value)}/></label>
 <label>All variable costs per unit ($)<input required inputMode="decimal" placeholder="Including fees and Hawaii freight" value={entry.unitVariableCost} onChange={e=>change('unitVariableCost',e.target.value)}/></label>
 <label>Proposed retail price ($)<input inputMode="decimal" placeholder="Blank = 20% margin floor" value={entry.unitPrice} onChange={e=>change('unitPrice',e.target.value)}/></label>
 <label>Actual product photo<input key={photoKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0]??null;setError('');if(f&&(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10*1024*1024)){setError('Choose a JPG, PNG or WebP photo up to 10 MB.');setPhoto(null);setPhotoKey(k=>k+1);change('artworkConfirmed',false);return}setPhoto(f);change('artworkConfirmed',false)}}/></label>
 </div>
 <label className={styles.check}><input type="checkbox" checked={entry.stockConfirmed} onChange={e=>change('stockConfirmed',e.target.checked)}/> Quantity is physically confirmed and available, after reservations.</label>
 <label className={styles.check}><input type="checkbox" checked={entry.costsConfirmed} onChange={e=>change('costsConfirmed',e.target.checked)}/> Costs include all variable expenses and price-dependent fees at the proposed price.</label>
 <label className={styles.check}><input type="checkbox" disabled={!photo} checked={entry.artworkConfirmed} onChange={e=>change('artworkConfirmed',e.target.checked)}/> Photo accurately depicts this product and I have permission to use it.</label>
 <div className={styles.buttonRow}><button className={styles.primaryButton} type="submit">Add product draft</button></div>
 <p>Photos remain on this device. Only their filenames are recorded in draft details; uploads, image validation, and publishing are not connected.</p>
 </form></article>
 <div aria-live="polite">{error&&<p role="alert" className={styles.error}>{error}</p>}{notice&&<p>{notice}</p>}</div>
 {rows.length>0&&<><div className={styles.sectionHeading}><div><h3>{rows.length} product drafts</h3><p>Review before taking any action. Drafts clear when you reload this page.</p></div></div><div className={styles.grid}>{rows.map(r=><article className={styles.card} key={r.sku}><span className={styles.roleStatus}>{r.status==='owner-review'?'Ready for owner review — draft only':'Evidence required'}</span><h3>{r.name}</h3><p>{r.sku} · {r.category} · {r.quantity} proposed units</p><p>Margin floor: {money(r.minimumPriceCents)} · Proposed: {money(r.suggestedPriceCents)} · {(r.marginBps/100).toFixed(2)}%</p><p>Photo: {r.artwork??'Not attached'}</p>{r.blockers.length>0&&<ul>{r.blockers.map(b=><li key={b}>{b}</li>)}</ul>}<button className={styles.secondaryButton} type="button" onClick={()=>setRows(x=>x.filter(i=>i.sku!==r.sku))}>Remove draft</button></article>)}</div><div className={styles.buttonRow}><button className={styles.secondaryButton} type="button" onClick={()=>void copy()}>Copy draft batch</button></div></>}
 <div className={styles.reviewOnly}><ShieldCheck aria-hidden="true"/><p>No live listings, inventory, artwork, prices or orders are modified. Existing storefront SKU and stock reconciliation are required before publishing.</p></div>
 </section>
}
