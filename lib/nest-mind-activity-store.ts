import 'server-only';
import {Pool} from 'pg';
import {attachDatabasePool} from '@vercel/functions';
import {activityConnection,writeCompletedRun,listCompletedRuns,type ActivityQuery,type ActivitySummary,type AuditStatus} from './nest-mind-activity';
let pool:Pool|undefined;
function activityPool():Pool|null{
 const connectionString=activityConnection(process.env);
 if(!connectionString)return null;
 if(!pool){pool=new Pool({connectionString,max:2,connectionTimeoutMillis:4000,idleTimeoutMillis:10000,statement_timeout:4000});attachDatabasePool(pool)}
 return pool;
}
export function activityQuery():ActivityQuery|null{
 const p=activityPool();return p?async(sql,params)=>p.query(sql,params):null;
}
// Private deterministic operations only. Same pinned isolated host, no
// fallback to the storefront or production database; actual atomic transaction.
export function activityTransaction():null|(<T>(work:(query:ActivityQuery)=>Promise<T>)=>Promise<T>){
 const p=activityPool();if(!p)return null;
 return async<T>(work:(query:ActivityQuery)=>Promise<T>)=>{
  const client=await p.connect();
  try{
   await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
   const result=await work(async(sql,params)=>client.query(sql,params));
   await client.query('COMMIT');return result;
  }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
 }
}
export async function saveActivity(ownerId:string,requestId:string,summary:ActivitySummary):Promise<AuditStatus>{
 try{const query=activityQuery();return query?await writeCompletedRun(query,ownerId,requestId,summary):'disabled'}catch{return 'unavailable'}
}
export async function activityHistory(ownerId:string){
 try{const query=activityQuery();if(!query)return {status:'disabled' as const,runs:[]};return {status:'connected' as const,runs:await listCompletedRuns(query,ownerId)}}catch{return {status:'unavailable' as const,runs:[]}}
}
