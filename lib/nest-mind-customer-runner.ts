export type LeadEvidence={leadId:string;sourceVerified:boolean;contactPermitted:boolean;relevant:boolean;observedAt:string};
export function reviewCustomerLead(e:LeadEvidence,now:string,paused:boolean){
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(e.leadId)||[e.sourceVerified,e.contactPermitted,e.relevant,paused].some(v=>typeof v!=='boolean'))throw new RangeError('Invalid lead evidence');
 const base={leadId:e.leadId,canSend:false as const,canSpend:false as const};
 const age=Date.parse(now)-Date.parse(e.observedAt);
 if(paused)return {...base,status:'paused' as const};
 if(!e.sourceVerified||!Number.isFinite(age)||age<0||age>86400000)return {...base,status:'needs-evidence' as const};
 return {...base,status:e.contactPermitted&&e.relevant?'draft-for-owner-review' as const:'skip' as const};
}
