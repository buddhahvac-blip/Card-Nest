import {z} from 'zod';
import {currentUser} from '@/lib/auth/server';
import {transaction} from '@/lib/postgres';
import {ensureUser} from '@/lib/commerce';
import {failure,json,RequestError,rateLimit,strictBody} from '@/lib/http';
import {CampaignError,readTeamCampaign,startTeamCampaign,advanceTeamCampaign} from '@/lib/rune-team-campaign';
export const dynamic='force-dynamic';
const command=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('start'),floor:z.number().int().min(1).max(30),team:z.array(z.string().min(1).max(80)).length(3)}),
 z.strictObject({action:z.literal('round'),battleId:z.string().uuid(),revision:z.number().int().min(0).max(100),commands:z.array(z.strictObject({actor:z.string().regex(/^player:[0-2]$/),move:z.enum(['strike','skill','special','guard']),target:z.string().regex(/^(player|enemy):[0-2]$/)})).min(1).max(3)})
]);
function enabled(){return process.env.RUNE_TEAM_CAMPAIGN_ENABLED==='true'}
function campaignFailure(error:unknown){return error instanceof CampaignError?failure(new RequestError(error.message,error.status)):failure(error)}
export async function GET(){
 if(!enabled())return json({enabled:false,signedIn:false});
 try{const user=await currentUser();if(!user)return json({enabled:true,signedIn:false});const progress=await transaction(c=>readTeamCampaign(c,user.userId));return json({enabled:true,signedIn:true,...progress});}catch(error){return campaignFailure(error)}
}
export async function POST(req:Request){
 if(!enabled())return failure(new RequestError('Saved team campaign is not enabled.',403));
 try{const user=await currentUser();if(!user)throw new RequestError('Sign in to save your campaign.',401);
  const data=await strictBody(req,command);await rateLimit('rune-team-campaign:'+user.userId,60);
  const result=await transaction(async c=>{await ensureUser(c,user.userId);return data.action==='start'?{battle:await startTeamCampaign(c,user.userId,data.floor,data.team)}:advanceTeamCampaign(c,user.userId,data.battleId,data.revision,data.commands)});
  return json(result)
 }catch(error){return campaignFailure(error)}
}
