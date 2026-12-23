import {evaluateStrategy} from './meridian-strategy';
export type StrategyEvidence = {catalogCount:number; freshMarketSkuCount:number; supplierCount:number; unconfirmedUnits:number};
export function recommendStrategies(e:StrategyEvidence){
 const ideas=[
 {id:'inventory',title:'Confirm inventory before themed bundles',trigger:e.unconfirmedUnits>0,evidence:`${e.unconfirmedUnits} unconfirmed units`,next:'Confirm custody and costs, then design a lore-aligned bundle using available stock.'},
 {id:'market',title:'Validate demand for immersive releases',trigger:e.freshMarketSkuCount<e.catalogCount,evidence:`${e.freshMarketSkuCount} of ${e.catalogCount} catalog SKUs have fresh references`,next:'Refresh exact SKU references and validate local demand before pricing a seasonal release.'},
 {id:'supplier',title:'Qualify wholesale opportunities',trigger:e.supplierCount>0,evidence:`${e.supplierCount} imported supplier records; qualification not established`,next:'Verify supplier identity, availability, landed Hawaii costs and terms.'},
 {id:'retention',title:'Explore a First Flight loyalty experience',trigger:true,evidence:'Creative hypothesis; customer demand not established',next:'Draft a no-spend concept and validate customer interest before budgeting.'}
 ];
 return ideas.filter(i=>i.trigger).map(({trigger,...i})=>({...i,...evaluateStrategy({revenueCents:null,variableCostCents:null,upfrontCents:null,authorizedCapitalCents:null,evidenceVerified:false,brandFit:false,customerValue:false,riskReviewed:false})}));
}
