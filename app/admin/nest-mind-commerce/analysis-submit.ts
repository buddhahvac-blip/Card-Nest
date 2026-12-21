import type {z} from 'zod';
import type {analysisJobSchema} from '@/lib/nest-mind-analysis-worker';
export type AnalysisRequest={serialized:string;id:string};
export type AnalysisJob=z.input<typeof analysisJobSchema>;
export async function submitAnalysis(job:AnalysisJob,previous:{current:AnalysisRequest|null}){
 const serialized=JSON.stringify(job);
 const id=previous.current?.serialized===serialized?previous.current.id:crypto.randomUUID();
 previous.current={serialized,id};
 const response=await fetch('/api/internal/nest-mind-execution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'enqueue',requestId:id,job})});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Analysis queue unavailable.');
 return `Analysis request ${result.requestId}: ${result.status}${result.duplicate?' (existing request)':''}. Open AI agents, refresh analysis jobs and run the pending batch.`;
}
