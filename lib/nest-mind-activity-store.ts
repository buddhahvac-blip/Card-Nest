import 'server-only';
import {Pool} from 'pg';
import {attachDatabasePool} from '@vercel/functions';
import {activityConnection,writeCompletedRun,listCompletedRuns,type ActivityQuery,type ActivitySummary,type AuditStatus} from './nest-mind-activity';
let pool:Pool|undefined;
export function activityQuery():ActivityQuery|null{
 const connectionString=activityConnection(process.env);
 if(!connectionString)return null;
 if(!pool){pool=new Pool({connectionString,max:2,connectionTimeoutMillis:4000,idleTimeoutMillis:10000,statement_timeout:4000});attachDatabasePool(pool)}
 return async(sql,params)=>pool!.query(sql,params);
}
export async function saveActivity(ownerId:string,requestId:string,summary:ActivitySummary):Promise<AuditStatus>{
 try{const query=activityQuery();return query?await writeCompletedRun(query,ownerId,requestId,summary):'disabled'}catch{return 'unavailable'}
}
export async function activityHistory(ownerId:string){
 try{const query=activityQuery();if(!query)return {status:'disabled' as const,runs:[]};return {status:'connected' as const,runs:await listCompletedRuns(query,ownerId)}}catch{return {status:'unavailable' as const,runs:[]}}
}
