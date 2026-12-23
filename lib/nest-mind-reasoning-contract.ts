/** Provider-independent review contract, shared by isolated cloud and local comparison. */
// Only aggregate counts and a bounded action allowlist may pass to either model.
export const ACTIONS={
 'verify-stock':'Confirm physical custody and available stock before listing or fulfilling.',
 'verify-supplier':'Verify supplier identity, exact SKU quotes, minimums and Hawaii freight.',
 'refresh-market':'Obtain current exact-SKU market references and validate local resale costs.',
 'verify-sales':'Connect authorized sales and cost evidence before recommending financial decisions.',
 'verify-feeds':'Resolve missing or stale authorized sources before expanding automation.'
} as const;
export type Action=keyof typeof ACTIONS;
export type ReasoningSnapshot={catalogCount:number;freshMarketSkuCount:number;supplierCount:number;unconfirmedUnits:number;missingFeeds:number};
export function evidence(input:ReasoningSnapshot):ReasoningSnapshot{
 const data={catalogCount:input.catalogCount,freshMarketSkuCount:input.freshMarketSkuCount,supplierCount:input.supplierCount,unconfirmedUnits:input.unconfirmedUnits,missingFeeds:input.missingFeeds};
 if(Object.values(data).some(v=>!Number.isSafeInteger(v)||v<0||v>1_000_000_000)||data.freshMarketSkuCount>data.catalogCount)throw new RangeError('Invalid evidence counts');
 return data;
}
export function candidates(data:ReasoningSnapshot):Action[]{
 const result:Action[]=[];
 if(data.unconfirmedUnits>0)result.push('verify-stock');
 // Imported supplier references do not establish qualified suppliers, even if there are zero references.
 result.push('verify-supplier');
 if(!data.catalogCount||data.freshMarketSkuCount<data.catalogCount)result.push('refresh-market');
 result.push('verify-sales');
 if(data.missingFeeds>0)result.push('verify-feeds');
 return result;
}
export function rankedActions(raw:unknown,allowed:Action[]):Action[]|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==1||!Object.hasOwn(raw,'priorities'))return null;
 const list=(raw as {priorities:unknown}).priorities;
 if(!Array.isArray(list)||list.length!==allowed.length||new Set(list).size!==allowed.length||list.some(v=>typeof v!=='string'||!allowed.includes(v as Action)))return null;
 return list as Action[];
}
export const plan=(items:Action[])=>items.map(id=>({id,label:ACTIONS[id]}));

export const REASONING_SYSTEM_PROMPT="You are a small business evidence-review assistant. Rank every supplied action ID by what best reduces operational risk and unlocks verified contribution profit, customer retention, and original brand-aligned experiences. Prioritize evidence gaps that prevent safe decisions; distinguish observed counts from demand or profit. Consider downside exposure and low-capital validation before expansion. Return only JSON with one key: priorities, an array containing each allowed action ID exactly once. Do not invent actions, request tools, authorize purchases, or claim missing evidence is verified.";
export function reasoningTask(input:ReasoningSnapshot){
 const data=evidence(input),allowed=candidates(data);
 return {data,allowed,messages:[{role:'system' as const,content:REASONING_SYSTEM_PROMPT},{role:'user' as const,content:JSON.stringify({data,allowed})}]};
}
export function parseLocalRanking(text:string,input:ReasoningSnapshot){
 if(typeof text!=='string'||text.length>4096)return null;
 try{return rankedActions(JSON.parse(text),candidates(evidence(input)))}catch{return null}
}
export function compareOrder(local:Action[],reference:Action[]){
 if(local.length!==reference.length||local.length===0||new Set(local).size!==local.length||new Set(reference).size!==reference.length||local.some(id=>!reference.includes(id)))throw new RangeError('Ranking sets differ');
 let agreed=0,pairs=0;
 for(let i=0;i<local.length;i++)for(let j=i+1;j<local.length;j++){pairs++;if(reference.indexOf(local[i])<reference.indexOf(local[j]))agreed++}
 return {topMatches:local[0]===reference[0],agreedPairs:agreed,totalPairs:pairs};
}
