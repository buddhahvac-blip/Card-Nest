export type NavigationItem = {
  label: string;
  href: string;
  section?: string;
  note?: string;
};

export type NavigationGroup = { label: string; items: readonly NavigationItem[] };

export const navigationGroups: readonly NavigationGroup[] = [
  {label:'Shop',items:[
    {label:'Pokémon',href:'/pokemon-collectibles',note:'Sealed sets and market prices'},
    {label:'One Piece',href:'/one-piece-collectibles',note:'Boosters, boxes and graded cards'},
    {label:'Collector store',href:'/shop',note:'Store preview · checkout disabled'},
    {label:'Retail partners',href:'/retail-partners'},
  ]},
  {label:'Hatch Foil Live',items:[
    {label:'Explore the marketplace',href:'/live',note:'Independent sellers · coming soon'},
    {label:'Discover shows',href:'/live/discover',note:'Browse upcoming practice shows'},
    {label:'Become a seller',href:'/live/sellers',note:'Apply for the private pilot'},
  ]},
  {label:'Collect & Play',items:[
    {label:'Rune Dungeon',href:'/rune-dungeon',note:'Explore the Rune Worlds'},
    {label:'Season One',href:'/#Season%201',section:'Season 1'},
    {label:'Discover Guardians',href:'/#Discover',section:'Discover'},
    {label:'Nest Battles',href:'/play',note:'Practice alpha'},
    {label:'Digital card game',href:'/digital-card-game'},
    {label:'Collector showcase',href:'/showcase'},
    {label:'Collection albums',href:'/albums'},
  ]},
  {label:'More',items:[
    {label:'About NestRune',href:'/about'},
    {label:'Join the beta',href:'/beta'},
    {label:'Founding Flight',href:'/join'},
    {label:'Founding Guardians',href:'/founders'},
    {label:'Collector guides',href:'/guides'},
    {label:'Feedback',href:'/feedback'},
    {label:'Support',href:'/support'},
  ]},
];

// The mobile drawer leads with the three main collector paths, not a second level of menus.
export const navigationMobileQuickLinks:readonly NavigationItem[]=[
 {label:'Pokémon',href:'/pokemon-collectibles'},
 {label:'One Piece',href:'/one-piece-collectibles'},
 {label:'Hatch Foil Live',href:'/live'},
];

export const navigationHome: NavigationItem = {label:'NestRune home',href:'/#Explore',section:'Explore'};
export const navigationPacks: NavigationItem = {label:'Free Packs',href:'/#packs'};
export const navigationAccount: NavigationItem = {label:'My Nest',href:'/#My%20Nest',section:'My Nest'};

// Always-visible shortcut to the primary playable adventure.
export const navigationDungeon: NavigationItem = {label:'Rune Dungeon',href:'/rune-dungeon'};
