import type {Metadata} from 'next';
import TeamBattlePreview from '../team-battle-preview/team-preview';
export const metadata:Metadata={title:'Rune Dungeon · Team Campaign',description:'Play the free three-Guardian campaign and unlock levels. Rewards are not active in this pilot.',robots:{index:false,follow:false}};
export default function TeamCampaignPage(){return <TeamBattlePreview campaign/>}
