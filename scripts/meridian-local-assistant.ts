import {Pool} from 'pg';
import {askConfiguredLocalModel,resolveLocalModel} from '../lib/meridian-local-model';
import {runOwnerAssistantOnce} from '../lib/meridian-owner-assistant-worker';
// Run on owner's hardware, using a newly provisioned worker-only DB login/token.
// Never use the app DB role or production DB URL; no listener or inbound tunnel.
const connectionString=process.env.MERIDIAN_ASSISTANT_WORKER_DB_URL;
const token=process.env.MERIDIAN_ASSISTANT_WORKER_TOKEN;
const model=resolveLocalModel(process.env.MERIDIAN_ASSISTANT_OLLAMA_MODEL);
if(!connectionString||!token)throw Error('Scoped worker configuration is required.');
const pool=new Pool({connectionString,max:1,connectionTimeoutMillis:5000,statement_timeout:5000});
try{
 const result=await runOwnerAssistantOnce((sql,params)=>pool.query(sql,params),token,messages=>askConfiguredLocalModel(model,messages));
 console.log(JSON.stringify(result)); // status and opaque ID only; never log credentials/context
}finally{await pool.end()}
