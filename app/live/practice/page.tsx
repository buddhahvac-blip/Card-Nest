import type {Metadata} from 'next';
import Link from 'next/link';
import PracticeRoom from './room';
import styles from '../live.module.css';

export const metadata:Metadata={title:'Hatch Foil — Shared Practice',description:'Private link-only Hatch Foil practice rooms.',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function PracticePage(){
 return <main className={styles.shell}>
  <div className={styles.top}><Link href="/live/studio">◇ Hatch Foil · Rehearsal studio</Link><span className={styles.badge}>SHARED PRACTICE · NO MONEY</span></div>
  <div className={styles.hero}><span>HATCH FOIL · BY NESTRUNE</span><h1>The Hatchery</h1><p>Rehearse a show with verified beta collectors. Private video pilot, featured items, and practice bids in one room. No order, inventory reservation, or payment.</p></div>
  <PracticeRoom/>
 </main>
}
