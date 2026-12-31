import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {createAssistantHandlers} from '@/lib/meridian-assistant-api';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handlers=createAssistantHandlers({owner:studioOwner,query:activityQuery,allow:(q,ownerId)=>allowPilotReview(q,ownerId,'enqueue')});
export const GET=handlers.GET;
export const POST=handlers.POST;
