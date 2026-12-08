import Link from 'next/link';
import type {Metadata} from 'next';
import PhysicalShop from './physical-shop';
export const metadata:Metadata={title:'Collector Store',robots:{index:false,follow:false}};
export default function Page(){return <main className="shell" style={{maxWidth:1180}}><Link className="brand" href="/">✧ NestRune</Link><div className="eyebrow" style={{marginTop:25}}>COLLECTOR STORE · PREVIEW</div><h1 className="page-title">Shop the Nest</h1><p>Verified physical collectibles from Hawaiʻi. Build your cart and request a confirmed shipping and tax quote. No payment is collected in this preview.</p><div className="actions"><Link className="outline" href="/pokemon-collectibles">Pokémon collection</Link><Link className="outline" href="/one-piece-collectibles">One Piece collection</Link></div><PhysicalShop/></main>}
