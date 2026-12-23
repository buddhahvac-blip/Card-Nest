import {evaluateStrategy} from './meridian-strategy';
import type {StrategyEvidence} from './meridian-recommendations';
export const CREATIVE_CONCEPTS=[
 {id:'first-flight',title:'First Flight collector journal',experience:'A lore-led collection journal with optional milestones and no purchase requirement.',metric:'Return visits and voluntary milestone completion',validation:'Test a free mockup with customers before building.'},
 {id:'nest-bundles',title:'Curated Nest journeys',experience:'Clearly disclosed themed card bundles with original NestRune storytelling.',metric:'Contribution margin and bundle conversion',validation:'Confirm physical stock, item contents, demand and all costs.'},
 {id:'guardian-stories',title:'Guardian field notes',experience:'Original short stories and collecting education linked to relevant catalog pages.',metric:'Engaged visits and catalog click-through',validation:'Draft original copy and review intellectual property and customer interest.'}
] as const;
export function creativeReview(e:StrategyEvidence){
 return CREATIVE_CONCEPTS.map(c=>({...c,inventoryBlocked:c.id==='nest-bundles'&&e.unconfirmedUnits>0,assessment:evaluateStrategy({revenueCents:null,variableCostCents:null,upfrontCents:null,authorizedCapitalCents:null,evidenceVerified:false,brandFit:false,customerValue:false,riskReviewed:false}),guardrails:['Preserve original NestRune lore and artwork','Disclose product contents and terms accurately','No misleading scarcity or purchase pressure','No publishing or spending without authorization']}));
}
