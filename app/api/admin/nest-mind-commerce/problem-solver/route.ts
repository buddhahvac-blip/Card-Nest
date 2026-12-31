import {studioOwner} from '@/lib/studio-auth';
import {activityQuery,activityTransaction} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {createProblemSolverHandlers} from '@/lib/meridian-problem-solver-api';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const h=createProblemSolverHandlers({owner:studioOwner,query:activityQuery,txn:activityTransaction,allow:(q,o)=>allowPilotReview(q,o,'task')});
export const GET=h.GET;
export const POST=h.POST;
