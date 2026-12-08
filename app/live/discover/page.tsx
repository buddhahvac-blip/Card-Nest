import type {Metadata} from 'next';
import Link from 'next/link';
import Discovery from './discovery';
import styles from '../live.module.css';
export const metadata:Metadata={title:'Discover Hatch Foil shows',description:'Private beta marketplace directory',robots:{index:false,follow:false}};
export default function DiscoverPage(){
 return <main className={styles.shell}><div className={styles.top}><Link href="/live">◇ Hatch Foil Live</Link><span className={styles.badge}>PRIVATE DIRECTORY · NO SALES</span></div><div className={styles.hero}><span>COLLECTOR DISCOVERY</span><h1>Find your next show.</h1><p>Explore upcoming practice shows across independent channels, save favorites, and prepare your collector journey. Listings are not public streams.</p></div><Discovery/><section className={styles.discoveryBand}><div><span className={styles.kicker}>NEW TO NESTRUNE?</span><h2>Start with a free pack.</h2><p>Eligible signed-in collectors can claim and save available free beta packs in My Nest.</p></div><Link className={styles.primaryLink} href="/#packs">Explore free packs</Link></section></main>
}
