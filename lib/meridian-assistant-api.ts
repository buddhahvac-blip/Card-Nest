// Pure handler factory; production route supplies real verified owner auth, isolated
// query and rate-limiter. Synthetic QA supplies only disposable in-memory dependencies.
import type {ActivityQuery} from './nest-mind-activity';
import {strictBody,json,failure} from './http';
import {assistantInput} from './meridian-owner-assistant';
type Owner={userId:string;verified:boolean};
type Dependencies={owner:()=>Promise<Owner|null>;query:()=>ActivityQuery|null;allow:(query:ActivityQuery,ownerId:string)=>Promise<boolean>};
export function createAssistantHandlers(deps:Dependencies){
 return {
 async GET(){
  try{
   const owner=await deps.owner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);
   const query=deps.query();if(!query)return json({error:'Assistant storage is disabled.'},503);
   const [jobs,alerts,suggestions]=await Promise.all([query('SELECT * FROM nest_mind_pilot.assistant_list($1)',[owner.userId]),query("SELECT alert_id,category,priority,created_at FROM nest_mind_pilot.owner_alerts WHERE owner_id=$1 AND reviewed_at IS NULL ORDER BY CASE priority WHEN 'important' THEN 0 WHEN 'review' THEN 1 ELSE 2 END,created_at DESC LIMIT 50",[owner.userId]),query('SELECT s.*,a.title FROM nest_mind_pilot.assistant_suggestions($1) s JOIN nest_mind_pilot.owner_alerts a ON a.owner_id=$1 AND a.alert_id=s.alert_id',[owner.userId])]);
   return json({jobs:jobs.rows,alerts:alerts.rows,suggestions:suggestions.rows});
  }catch(e){return failure(e)}
 },
 async POST(req:Request){
  try{
   const owner=await deps.owner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);
   const data=await strictBody(req,assistantInput,2048);
   const query=deps.query();if(!query)return json({error:'Assistant storage is disabled.'},503);
   if(!await deps.allow(query,owner.userId))return json({error:'Please wait a minute before trying again.'},429);
   const {rows}=await query('SELECT * FROM nest_mind_pilot.assistant_enqueue($1,$2,$3,$4,$5,$6)',[owner.userId,data.requestId,data.intent,data.alertId,data.approved,data.source]);
   return rows.length?json(rows[0],202):json({error:'Task unavailable: paused, full, or alert access rejected.'},409);
  }catch(e){return failure(e)}
 }
 };
}
