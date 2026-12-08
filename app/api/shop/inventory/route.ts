import {database} from '@/lib/postgres';
import {studioOwner} from '@/lib/studio-auth';
import {failure,json,RequestError,strictBody,rateLimit} from '@/lib/http';
import {inventoryInput,storePreviewEnabled} from '@/lib/physical-store';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const fields='sku,name,category,condition,price_cents,quantity,photo_path,verified,revision';
export async function GET(req:Request){try{
 if(!storePreviewEnabled())return json({enabled:false,products:[]});
 if(new URL(req.url).searchParams.get('admin')==='1'){
  const owner=await studioOwner();if(!owner?.verified)throw new RequestError('Verified founder access required',403);
  const r=await database().query('SELECT '+fields+' FROM physical_inventory ORDER BY sku LIMIT 1000');return json({enabled:true,products:r.rows});
 }
 const r=await database().query('SELECT sku,name,category,condition,price_cents,quantity,photo_path FROM physical_inventory WHERE verified=true AND quantity>0 ORDER BY name LIMIT 1000');return json({enabled:true,products:r.rows});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(!storePreviewEnabled())throw new RequestError('Store preview is closed',503);
 const owner=await studioOwner();if(!owner?.verified)throw new RequestError('Verified founder access required',403);
 const p=await strictBody(req,inventoryInput,4096);await rateLimit('physical-inventory:'+owner.userId,30);
 const values=[p.sku,p.name,p.category,p.condition,p.price_cents,p.quantity,p.photo_path,p.verified,owner.userId];
 const r=p.revision===0?await database().query('INSERT INTO physical_inventory(sku,name,category,condition,price_cents,quantity,photo_path,verified,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING '+fields,values):await database().query('UPDATE physical_inventory SET name=$2,category=$3,condition=$4,price_cents=$5,quantity=$6,photo_path=$7,verified=$8,updated_by=$9,updated_at=now(),revision=revision+1 WHERE sku=$1 AND revision=$10 RETURNING '+fields,[...values,p.revision]);
 if(!r.rowCount)throw new RequestError('Inventory changed; reload before saving',409);
 return json({product:r.rows[0]});
}catch(e){return failure(e)}}
