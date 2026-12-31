import type {Metadata} from 'next';
import TeamBattlePreview from './team-preview';
export const metadata:Metadata={title:'Rune Dungeon · Team Battle Lab',description:'A private gameplay test of three-on-three Guardian battles. No saved rewards or purchases.',robots:{index:false,follow:false}};
export default function Page(){return <TeamBattlePreview/>;}
