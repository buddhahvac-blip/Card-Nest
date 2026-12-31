import {z} from 'zod';
const productScope=z.strictObject({
 intent:z.enum(['diagnose-margin','compare-supplier-offers']),sku:z.string().regex(/^[A-Z0-9_-]{1,40}$/),productId:z.number().int().positive().max(2147483647),
 destinationRegion:z.string().regex(/^[A-Z]{2}$/),quantity:z.number().int().min(1).max(20),supplierId:z.string().regex(/^[a-z0-9_-]{1,80}$/).nullable()
}).refine(s=>s.intent==='diagnose-margin'?s.supplierId!==null:s.supplierId===null);
const supplierScope=z.strictObject({intent:z.literal('investigate-supplier'),sku:z.null(),productId:z.null(),destinationRegion:z.null(),quantity:z.null(),supplierId:z.string().regex(/^[a-z0-9_-]{1,80}$/)});
const scope=z.union([supplierScope,productScope]);
export type ProblemScope=z.infer<typeof scope>;
export const problemActionSchema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('propose'),requestId:z.string().uuid(),scope}),
 z.strictObject({action:z.literal('approve'),requestId:z.string().uuid(),proposalDigest:z.string().regex(/^[a-f0-9]{64}$/),approved:z.literal(true)}),
 z.strictObject({action:z.literal('resume'),requestId:z.string().uuid(),proposalDigest:z.string().regex(/^[a-f0-9]{64}$/)})
]);
export type Calculation={basis:string,currency:string,quantity:number,unitMarketReferenceCents:number,projectedRevenueCents:number,
 allVariableCostsCents:number,percentagePaymentFeeCents:number,contributionCents:number,marginBps:number,minimumUnitPriceCents:number,meets20Percent:boolean};
export type ProblemReport={scope:ProblemScope,marketReference:null|{snapshotKey:string,observedAt:string,unitCents:number},
 decision:'HELD'|'INTERNAL_REVIEW_ELIGIBLE',reasons:string[],candidates:Array<{supplierId:string,supplierName:string,account:string,directFulfillment:string,
 offerAccess:string,imageRights:string,termsObservedAt:string|null,offerObservedAt:string|null,quoteExpiresAt:string|null,
 evidence:{programEvidenceKey:string|null,offerReviewRequestId:string|null,snapshotKey:string|null},
 decision:string,reasons:string[],calculation:Calculation|null,programSummary?:string,nextStep?:string}>,canPublish:false,canPurchase:false,canCharge:false,canContact:false,label:string};
export type ProblemArtifact={kind:'private-problem-report',report:ProblemReport,createdAt:string,externalActionsExecuted:false,unresolvedBusinessAction:true}|
 {kind:'blocked-private-task',reason:string,externalActionsExecuted:false,unresolvedBusinessAction:true};
export type ProblemEntry={requestId:string,scope:ProblemScope,proposalDigest:string,createdAt:string,expiresAt:string,status:'proposed'|'queued'|'completed'|'blocked',preview:ProblemReport,artifact:ProblemArtifact|null};
export type ProblemOptions={products:Array<{sku:string,productId:number,name:string}>,suppliers:Array<{id:string,name:string}>,history:ProblemEntry[]};
