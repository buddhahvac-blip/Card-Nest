import {studioOwner} from '@/lib/studio-auth';
import CommercePilot from './pilot';
import styles from './pilot.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Nest Mind | Commerce Intelligence',robots:{index:false,follow:false}};
export default async function Page(){
 const owner=await studioOwner().catch(()=>null);
 if(!owner||!owner.verified)return <main className={styles.shell}><header className={styles.header}><div><p className={styles.eyebrow}>NESTRUNE / OWNER TOOLS</p><h1>Private owner access</h1><p>Sign in with your verified NestRune owner account to open Nest Mind.</p></div></header><section className={styles.review}><h2>Sign in required</h2><p>Only an authorized, verified owner can view the command center. No reports or agent data are available until access is confirmed.</p><p><a className={styles.backLink} href="/auth?next=%2Fadmin%2Fnest-mind-commerce">Sign in to NestRune</a></p><p><a className={styles.backLink} href="https://nestrune-owner-feed.vercel.app/">Return to owner dashboard</a></p></section></main>;
 return <CommercePilot/>;
}
