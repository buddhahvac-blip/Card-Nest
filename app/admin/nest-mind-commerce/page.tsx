import {studioOwner} from '@/lib/studio-auth';
import {notFound} from 'next/navigation';
import CommercePilot from './pilot';
export const dynamic='force-dynamic';
export const metadata={title:'Nest Mind | Commerce Intelligence',robots:{index:false,follow:false}};
export default async function Page(){
 const owner=await studioOwner().catch(()=>null);
 if(!owner||!owner.verified)notFound();
 return <CommercePilot/>;
}
