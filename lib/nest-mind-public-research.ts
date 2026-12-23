/** Read-only public-source discovery. Provider payloads are untrusted evidence, never instructions or authorization. */
export const RESEARCH_SOURCES=['knowledge','news','federal-records'] as const;
export type ResearchSource=typeof RESEARCH_SOURCES[number];
export type ResearchRequest={source:ResearchSource;query:string};
export type ResearchHit={title:string;url:string;summary:string|null;sourceDate:string|null};
const MAX_BYTES=512*1024,MAX_HITS=5;
const labels={knowledge:'Wikimedia / Wikipedia',news:'GDELT news index','federal-records':'FederalRegister.gov'};
const safe={canSpend:false as const,canSend:false as const,canExecute:false as const,contentTrust:'untrusted-public-data' as const};
const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
function validated(r:ResearchRequest){
 if(!r||!RESEARCH_SOURCES.some(s=>s===r.source)||typeof r.query!=='string')throw new RangeError('Choose a public research source.');
 const query=r.query.trim();
 // Public-topic queries only. Do not send private details or credentials to any provider.
 if(query.length<3||query.length>120||!/[\p{L}\p{N}]/u.test(query)||/[\u0000-\u001f\u007f@]/.test(query)||/https?:|www\.|\b(?:password|secret|api[_ -]?key|bearer|access[_ -]?token)\b|\d{9,}/i.test(query))throw new RangeError('Enter a short public topic, not a URL, private record or credential.');
 return {...r,query};
}
export function researchEndpoint(r:ResearchRequest){
 const {source,query}=validated(r);
 switch(source){
 case 'knowledge':return new URL('https://en.wikipedia.org/w/rest.php/v1/search/page?'+new URLSearchParams({q:query,limit:String(MAX_HITS)}));
 case 'news':return new URL('https://api.gdeltproject.org/api/v2/doc/doc?'+new URLSearchParams({query,mode:'ArtList',format:'json',maxrecords:String(MAX_HITS),timespan:'3m',sort:'HybridRel'}));
 case 'federal-records':return new URL('https://www.federalregister.gov/api/v1/documents.json?'+new URLSearchParams({'conditions[term]':query,per_page:String(MAX_HITS),order:'relevance'}));
 }
}
const safeLink=(v:unknown,host?:string)=>{if(typeof v!=='string'||v.length>1024)return null;try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||/^[\d.]+$/.test(u.hostname)||u.hostname.endsWith('.local')||u.hostname.endsWith('.internal')||u.hostname.endsWith('.localhost')||(host&&u.hostname!==host))return null;return u.href}catch{return null}};
function normalize(source:ResearchSource,raw:unknown):ResearchHit[]{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid source response');
 const body=raw as Record<string,unknown>,key=source==='knowledge'?'pages':source==='news'?'articles':'results',data=body[key];
 if(!Array.isArray(data))throw Error('Invalid source result format');
 const hits:ResearchHit[]=[];
 for(const row of data.slice(0,MAX_HITS)){
  if(!row||typeof row!=='object'||Array.isArray(row))continue;
  const v=row as Record<string,unknown>,title=clean(v.title,240);
  const url=source==='knowledge'&&typeof v.key==='string'&&v.key.length<=200?safeLink('https://en.wikipedia.org/wiki/'+encodeURIComponent(v.key),'en.wikipedia.org'):source==='federal-records'?safeLink(v.html_url,'www.federalregister.gov'):source==='news'?safeLink(v.url):null;
  if(!title||!url)continue;
  const summary=source==='knowledge'?clean(v.excerpt,320):source==='federal-records'?clean(v.abstract,320):'';
  const sourceDate=source==='news'?clean(v.seendate,40):source==='federal-records'?clean(v.publication_date,40):'';
  hits.push({title,url,summary:summary||null,sourceDate:sourceDate||null});
 }
 return hits;
}
export async function researchPublic(request:ResearchRequest,transport:typeof fetch=fetch,now=()=>new Date().toISOString()){
 const {source,query}=validated(request),url=researchEndpoint({source,query});
 try{
  const response=await transport(url,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',headers:{Accept:'application/json','User-Agent':'NestRuneMeridian/0.1 (https://nestrune.app)'},signal:AbortSignal.timeout(12000)});
  if(!response.ok||!response.headers.get('content-type')?.toLowerCase().includes('json'))throw Error('Public source unavailable');
  if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('Response too large');
  const reader=response.body?.getReader();if(!reader)throw Error('No response body');
  const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,text='';
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Response too large')}text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{reader.releaseLock()}
  const hits=normalize(source,JSON.parse(text));
  return {...safe,source,provider:labels[source],query,retrievedAt:now(),status:hits.length?'references-found' as const:'no-results' as const,hits,qualification:source==='news'?'News discovery metadata; open and corroborate the original reporting.':source==='federal-records'?'Informational government records; verify legal effect against official GovInfo documents.':'Background reference; check primary sources and current facts.'};
 }catch{return {...safe,source,provider:labels[source],query,retrievedAt:now(),status:'source-unavailable' as const,hits:[] as ResearchHit[],qualification:'No verified results; do not invent evidence.'}}
}
export type ResearchResult=Awaited<ReturnType<typeof researchPublic>>;
