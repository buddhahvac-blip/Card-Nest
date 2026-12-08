// The first family-aware pilot accepts only these fixed phrases, never arbitrary text.
export const viewerPhrases={hello:'Hello, collectors!',thanks:'Thanks for the show!',closer:'Could we see a closer view?',condition:'Can you show the card condition?',next:'What is coming up next?',nice:'Nice card!'} as const;
export const hostPhrases={welcome:'Welcome to the show!',details:'Let’s take a closer look.',queue:'The next item is coming up.',break:'We’ll be right back.'} as const;
export const chatPhrases={...viewerPhrases,...hostPhrases};
export type Phrase=keyof typeof chatPhrases;
export type ChatMessage={id:string;phrase:Phrase;label:string;mine:boolean;created_at:string;hidden:boolean;reports:number};
export type ChatView={enabled:boolean;host:boolean;open:boolean;muted:boolean;ended:boolean;messages:ChatMessage[]};
