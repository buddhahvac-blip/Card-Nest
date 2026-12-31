import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import CheckoutPreview from './checkout-preview';
import './checkout-preview.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Checkout design preview · NestRune',robots:{index:false,follow:false}};
export default function Page(){
 // Private deployment review only; never route a live customer to the synthetic flow.
 if(process.env.VERCEL_ENV!=='preview')notFound();
 return <CheckoutPreview/>;
}
