import type {Metadata} from 'next';
import Link from 'next/link';
import SellerDashboard from './seller-dashboard';
import styles from '../live.module.css';
export const metadata:Metadata={title:'Hatch Foil Live — Seller studio',description:'Independent seller rehearsal onboarding',robots:{index:false,follow:false}};
export default function SellersPage(){
 return <main className={styles.shell}>
  <div className={styles.top}><Link href="/live">◇ Hatch Foil Live</Link><span className={styles.badge}>INDEPENDENT SELLER PILOT · PRIVATE</span></div>
  <div className={styles.hero}><span>YOUR CHANNEL · YOUR COLLECTOR COMMUNITY</span><h1>Seller Studio</h1><p>Apply for your own collector channel and prepare independent practice shows. Public streaming, sales and payouts are not enabled.</p></div>
  <SellerDashboard/>
 </main>
}
