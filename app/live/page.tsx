import type {Metadata} from 'next';
import Link from 'next/link';
import LiveRehearsal from './rehearsal';
import styles from './live.module.css';

export const metadata:Metadata={title:'Hatch Foil Live — Rehearsal',description:'Prepare a NestRune live collector show. Local rehearsal only.',robots:{index:false,follow:false}};
export default function LivePage(){
 return <main className={styles.shell}>
  <div className={styles.top}><Link href="/">✧ NestRune</Link><span className={styles.badge}>REHEARSAL CONCEPT · NO BROADCAST</span></div>
  <div className={styles.hero}><span>HATCH FOIL · BY NESTRUNE</span><h1>The Hatchery</h1><p>Prepare your next collector show, test your camera and rehearse a transparent sale of a specific physical item.</p></div>
  <LiveRehearsal/>
  <p className={styles.footer}>This workspace is local to your browser session. Nothing is published, recorded, purchased or charged. It does not access the live inventory, customer accounts or payments.</p>
 </main>
}
