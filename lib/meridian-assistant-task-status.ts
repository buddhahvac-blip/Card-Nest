type JobStatus={intent:string;status:string;created_at:string};
export function priorityTaskPresentation(jobs:JobStatus[],busy:boolean){
 const priority=jobs.filter(j=>j.intent==='prioritize-alerts');
 const pending=priority.find(j=>j.status==='running')??priority.find(j=>j.status==='queued');
 if(pending?.status==='running')return {disabled:true,label:'Approved · working',message:'Meridian is working on your approved plan.',state:'running'};
 if(pending?.status==='queued')return {disabled:true,label:'Approved · queued',message:'Your approval was saved. Meridian checks for work every 15 minutes while your computer and n8n are running.',state:'queued'};
 if(busy)return {disabled:true,label:'Saving approval…',message:'Saving your request. Please wait.',state:'saving'};
 const latest=priority[0];
 if(latest?.status==='blocked')return {disabled:false,label:'Approve again: What should I deal with first?',message:'The last task did not finish. Check that the computer is running before retrying.',state:'blocked'};
 if(latest?.status==='completed')return {disabled:false,label:'Approve: What should I deal with first?',message:'Latest plan is ready below. Approve again only if you want a fresh review.',state:'completed'};
 return {disabled:false,label:'Approve: What should I deal with first?',message:'Approve a read-only priority check.',state:'ready'};
}
