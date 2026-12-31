import {z} from 'zod';
export const assistantIntents=['prioritize-alerts','review-suppliers','draft-next-steps'] as const;
export type AssistantIntent=typeof assistantIntents[number];
export const assistantLabels: Record<AssistantIntent,string>={
 'prioritize-alerts':'What should I deal with first?',
 'review-suppliers':'Review supplier readiness',
 'draft-next-steps':'Draft my next steps'
};
// Each admitted action has a fixed executor contract. Adding another action requires
// a new explicit intent, evidence policy, review tests and owner authorization.
export const assistantTaskInstructions: Record<AssistantIntent,string>={
 'prioritize-alerts':'Rank unresolved/unreviewed counts by urgency and topic. Put customer-inquiry alerts first; give a concise, practical checklist and note when the individual ticket needs owner review.',
 'review-suppliers':'Compare captured supplier account, direct-fulfillment and offer-access states by business ID and observation date. Identify qualified versus pending or unknown; recommend a verification step, never a buy or a confirmed offer.',
 'draft-next-steps':'Create a short completed working draft/checklist for the owner based on the selected alert topic and recorded business evidence. Do not invent an addressee or claim a message was sent.'
};
export const assistantInput=z.strictObject({requestId:z.string().uuid(),intent:z.enum(assistantIntents),alertId:z.string().uuid().nullable(),approved:z.literal(true),source:z.enum(['manual','suggested'])});
// Plain language is mapped locally. No free text is persisted, transmitted to hardware or interpreted as permission to act.
export function classifyAssistantQuestion(question:string):AssistantIntent|null{
 const text=question.toLowerCase().trim();
 if(!text||text.length>400)return null;
 if(/@|https?:|\b\d{7,}\b|\b(?:send|contact|call|email|purchase|buy|order|pay|change|edit|update|delete|publish|deploy|refund|approve|execute|follow up)\b/.test(text))return null;
 if(/\b(?:draft|plan|next steps|prepare|recommend)\b/.test(text))return 'draft-next-steps';
 if(/\b(?:supplier|suppliers|fulfillment|wholesale|dropship|drop shipping|readiness)\b/.test(text))return 'review-suppliers';
 if(/\b(?:alert|alerts|attention|priority|prioritize|inquiries|requests|today|first)\b/.test(text))return 'prioritize-alerts';
 return null;
}
export const assistantEvidence=z.strictObject({
 capturedAt:z.string().min(1).max(60),unreviewedAlerts:z.array(z.strictObject({kind:z.enum(['customer-inquiry','business-review']),category:z.enum(['supplier','pricing','finance','inventory','marketing','operations','test']),priority:z.enum(['important','review','info']),count:z.number().int().nonnegative()})).max(42),
 selectedAlert:z.strictObject({kind:z.enum(['customer-inquiry','business-review']),category:z.enum(['supplier','pricing','finance','inventory','marketing','operations','test']),priority:z.enum(['important','review','info']),reviewed:z.boolean()}).nullable(),
 supplierPrograms:z.array(z.strictObject({supplier:z.enum(['rsc','bcw','cinereplicas','alliance-entertainment','diecast-dropshipper']),account:z.enum(['pending','onboarding-available','approved','blocked','unknown']),direct:z.enum(['advertised','confirmed','not-supported','unknown']),offerAccess:z.enum(['manual-quote','authorized-feed','unconfirmed','unavailable']),observedAt:z.string().min(1).max(60)})).max(5)
});
export const assistantClaim=z.strictObject({request_id:z.string().uuid(),lease:z.string().uuid(),intent:z.enum(assistantIntents),evidence:assistantEvidence});
