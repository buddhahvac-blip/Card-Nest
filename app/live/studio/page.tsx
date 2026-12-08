import type {Metadata} from 'next';
import Link from 'next/link';
import LiveRehearsal from '../rehearsal';
import styles from '../live.module.css';

export const metadata:Metadata={title:'Hatch Foil Live — Rehearsal',description:'Prepare a NestRune live collector show. Local rehearsal only.',robots:{index:false,follow:false}};
export default function LivePage(){
 return <main className={styles.shell}>
  <div className={styles.top}><Link href="/live">✧ Hatch Foil Live</Link><span className={styles.badge}>REHEARSAL CONCEPT · NO BROADCAST</span></div>
  <div className={styles.hero}><span>HATCH FOIL · BY NESTRUNE</span><h1>The Hatchery</h1><p>Prepare your next collector show, test your camera and rehearse a transparent sale of a specific physical item.</p></div>
  <section className={styles.stage} style={{marginBottom:24}}><h2>Shared practice rooms</h2><p>Invite verified beta collectors to rehearse timed auctions and fixed-price claims. No broadcast or real money.</p><Link href="/live/practice">Open shared practice studio ↗</Link></section><LiveRehearsal/>
  <p className={styles.footer}>The camera and running order below are local to your browser session. Nothing is published, recorded, purchased or charged. It does not access the live inventory, customer accounts or payments.</p>
 </main>
}
