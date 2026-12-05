// Offline-only audit. No resource-type denylist, no network calls, no result-count cap.
import {walk,resources,decode,diagnostics,declared} from './core.js?v=1.0.8';
const textDecoder=new TextDecoder();
const count=(obj,key)=>{obj[key]=(obj[key]||0)+1};
const counts=()=>Object.create(null);
const isType=x=>typeof x==='string'&&/^[A-Z][A-Za-z0-9]*$/.test(x);
export function classifyRequest(path){
 if(typeof path!=='string'||!path)return {type:null,operation:'unknown',parameters:[]};
 try{const u=new URL(path,'https://offline.invalid/');let seg=u.pathname.split('/').filter(Boolean).map(decodeURIComponent);const parameters=[...u.searchParams.entries()];
  // Strip identifiable FHIR service prefixes, without treating R4/FHIR as resource names.
  const version=seg.findLastIndex(s=>/^(?:R[2-6](?:B)?|STU[23]|DSTU2|[2-6]\.\d+(?:\.\d+)?)$/i.test(s));
  const fhir=seg.findLastIndex(s=>/^fhir$/i.test(s));const marker=Math.max(version,fhir);if(marker>=0)seg=seg.slice(marker+1);
  if(seg.at(-1)==='metadata'||seg.at(-1)==='smart-configuration')return {type:null,operation:'metadata',parameters};
  let operation='search',tail=seg.slice();if(tail.at(-1)?.startsWith('$'))operation=tail.pop();else if(tail.at(-1)==='_history'){tail.pop();operation='history';}else if(tail.at(-2)==='_history'){tail.splice(-2);operation='version-read';}
  let type=null;if(marker>=0||!/^https?:\/\//i.test(path)){if(isType(tail[0])&&tail.length<=2){type=tail[0];if(operation==='search'&&tail.length===2)operation='read';}}
  else if(tail.length===1&&isType(tail[0]))type=tail[0];
  else if(tail.length>=2&&isType(tail.at(-2))&&!isType(tail.at(-1))){type=tail.at(-2);if(operation==='search')operation='read';}
  else if(isType(tail.at(-1))){type=tail.at(-1);}
  return {type,operation:type?operation:'unparsed',parameters};
 }catch{return {type:null,operation:'unparsed',parameters:[]}};
}
function responseBody(row){let parsed=null,text=null,error=null;
 try{const encoded=row.rawBase64??row.responseBodyBase64;if(typeof encoded==='string'){text=textDecoder.decode(decode(encoded));try{parsed=JSON.parse(text)}catch{}}
 else if(row.body!==undefined){if(typeof row.body==='string'){text=row.body;try{parsed=JSON.parse(text)}catch{}}else parsed=row.body;}
 else if(typeof row.raw==='string'){text=row.raw;try{parsed=JSON.parse(text)}catch{}}}catch(e){error=e.message;}
 return {parsed,text,error};
}
export function createDeveloperAnalyzer(module={}){
 const out={sourceFiles:[],context:[],counts:counts(),statusCounts:counts(),operationCounts:counts(),parameters:counts(),diagnosticCounts:counts(),events:[],capabilities:[],fields:[],edges:[],matches:[],originalFiles:[],errors:[],uniqueResources:counts(),occurrences:counts(),noId:[],bundles:[],operationOutcomes:[],mixed200:0,diagnosticsOnly200:0,empty200:0,sourceRecords:[],resourceIndex:[],variantCounts:[],requestInventory:[],unclassifiedRequests:[],invalidConfiguredTypes:[],rawResponses:[]};
 const types=new Map(),files=new Set(),requests=new Map(),resourceIds=new Set(),map=new Map(),refPaths=new Map();
 function addType(type,origin,source){if(!isType(type))return null;let t=types.get(type);if(!t){t={type,origins:new Set(),evidence:[],advertised:false,operations:[],parameters:[],searchAttempts:0,searchResponses:0,readAttempts:0,sent:0,received:0,skipped:0,failed:0};types.set(type,t);}t.origins.add(origin);if(source)t.evidence.push(source);return t;}
 for(const type of module.resourceTypes||[]){if(!addType(type,'configured'))out.invalidConfiguredTypes.push(type);}
 function scan(body,source){walk(body,(v,path)=>{if(typeof v==='string'){const m=v.match(/^(?:https:\/\/[^?#]+\/)?([A-Z][A-Za-z0-9]*)\/([A-Za-z0-9.-]+)(?:\/_history\/([A-Za-z0-9.-]+))?$/);if(m){addType(m[1],'structural-reference',{...source,path});const ref=v; // preserve the original destination; never rewrite an external URL as a local resource
if(!refPaths.has(ref))refPaths.set(ref,[]);refPaths.get(ref).push({...source,path});out.edges.push({source,path,to:v,classification:'reference-shaped value; verify before retrieving'})}}});for(const {resource:r,path} of resources(body)){
  addType(r.resourceType,'returned-resource',{...source,path});const key=r.id?`${r.resourceType}/${r.id}`:null;
  if(key){const canonical=JSON.stringify(r, function(k,v){return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v});if(!map.has(key))map.set(key,new Map());const variants=map.get(key);if(!variants.has(canonical))variants.set(canonical,{resource:r,sources:[]});variants.get(canonical).sources.push({...source,path});count(out.occurrences,key);if(!resourceIds.has(key)){resourceIds.add(key);count(out.uniqueResources,r.resourceType)}}else out.noId.push({type:r.resourceType,source,path});
  out.resourceIndex.push({type:r.resourceType,id:r.id??null,version:r.meta?.versionId??null,source,path});
  if(r.resourceType==='CapabilityStatement'||r.resourceType==='Conformance')for(const rest of r.rest||[])for(const c of rest.resource||[]){const t=addType(c.type,'advertised',{...source,path});if(t){t.advertised=true;t.operations.push(...(c.interaction||[]));t.parameters.push(...(c.searchParam||[]));}out.capabilities.push({source,path,definition:c});}
  if(r.resourceType==='OperationOutcome'){out.operationOutcomes.push({source,path,resource:r});for(const issue of r.issue||[])count(out.diagnosticCounts,issue.details?.coding?.map(x=>x.code).join('|')||issue.code||'unknown');}
  if(r.resourceType==='Bundle')out.bundles.push({source,path,id:r.id??null,type:r.type,total:r.total??null,links:r.link||[],entries:(r.entry||[]).map(x=>({fullUrl:x.fullUrl,search:x.search,request:x.request,response:x.response}))});
 }}
 function record(e,source){if(!e||typeof e!=='object'){return;}const kind=typeof e.kind==='string'?e.kind:'unknown-json';count(out.counts,kind);
 const path=e.url??e.proposed??e.path??null;const info=classifyRequest(path);const t=addType(info.type,'request-event',source);if(typeof path==='string'){
  let req=requests.get(path);if(!req){req={path,...info,events:[]};requests.set(path,req);}req.events.push({kind,source,status:e.status??null,reason:e.reason??e.error??null});if(!info.type&&info.operation!=='metadata')out.unclassifiedRequests.push({path,source,operation:info.operation});
 }
 if(t){if(kind==='sent'){t.sent++;if(info.operation==='search')t.searchAttempts++;if(info.operation==='read')t.readAttempts++;}if(kind==='response'){t.received++;if(info.operation==='search')t.searchResponses++;}if(kind==='skipped')t.skipped++;if(kind==='network-error'||kind==='privacy-stop')t.failed++;}
 const {rawBase64,responseBodyBase64,body,raw,...metadata}=e;out.events.push({...metadata,kind,source,requestClassification:info});
 if(kind==='manifest'||kind==='context')out.context.push({source,event:e});if(Array.isArray(e.plan))for(const p of e.plan){const x=classifyRequest(p.path);addType(x.type,'planned-candidate',source)}if(Array.isArray(e.steps))for(const p of e.steps){const x=classifyRequest(p.path);addType(x.type,'planned-candidate',source)}
 if(kind==='original-file'){out.originalFiles.push({source,size:e.size,mime:e.mime,sha256:e.sha256,textExtracted:typeof e.text==='string'});return;}
 if(kind==='response'){
  count(out.statusCounts,String(e.status));count(out.operationCounts,`${info.type||'unclassified'} ${info.operation} HTTP ${e.status}`);for(const [k] of info.parameters)count(out.parameters,k);
  const b=responseBody(e);if(b.error)out.errors.push({source,error:b.error});
  out.rawResponses.push({source,contentType:e.contentType??null,status:e.status??null,bodyRepresentation:b.parsed!==null?'JSON':b.text!==null?'text/binary decoded as UTF-8':'unavailable',decodedText:b.parsed===null?b.text:null,parseError:b.error});
  const rr=resources(b.parsed),hasOutcome=rr.some(x=>x.resource.resourceType==='OperationOutcome'),hasOther=rr.some(x=>!['Bundle','OperationOutcome'].includes(x.resource.resourceType));
  if(Number(e.status)===200){if(hasOutcome&&hasOther)out.mixed200++;else if(hasOutcome)out.diagnosticsOnly200++;else if(b.parsed?.resourceType==='Bundle'&&!hasOther)out.empty200++;}
  scan(b.parsed,source);return;
 }
 if(kind==='resource'||kind==='unknown-json')scan(e.body??e,source);else if(e.body!==undefined)scan(e.body,source);else scan(e,source);
 }
 function parseOriginal(x,source){if(Array.isArray(x)){x.forEach((v,i)=>parseOriginal(v,{...source,path:`${source.path||'$'}[${i}]`}));return;}if(!x||typeof x!=='object')return;
 if(typeof x.kind==='string'){record(x,source);return;}
 if(x.field==='requests'){record({...x.value,kind:'response'},source);return;}
 if(['live','imported','attachments'].includes(x.field)){const v=Array.isArray(x.value)?x.value[1]:x.value;record({kind:'resource',body:v?.body??v,origin:x.field},source);return;}
 if(x.field){record({kind:'context',key:x.field,value:x.value},source);scan(x.value,source);return;}
 if(x.resourceType){record({kind:'resource',body:x},source);return;}
 if(x.url&&x.status!==undefined){record({...x,kind:'response'},source);return;}
 if(x.requests||x.resources||x.live||x.attachments){for(const [k,v] of Object.entries(x)){const src={...source,path:`${source.path||'$'}.${k}`};if(k==='requests'){const rows=Array.isArray(v)?v:Object.values(v||{});rows.forEach((r,i)=>record({...r,kind:'response'},{...src,path:`${src.path}[${i}]`}));}else if(['resources','live','attachments'].includes(k)){const rows=Array.isArray(v)?v:Object.values(v||{});rows.forEach((r,i)=>{const item=Array.isArray(r)?r[1]:r;record({kind:'resource',body:item?.body??item,origin:k},{...src,path:`${src.path}[${i}]`});});}else{scan(v,src);out.context.push({source:src,value:v});}}return;}
 record({kind:'unknown-json',body:x},source);
 }
 function ingest(e){const source={file:e.sourceFile||'local run',line:e.line??null,seq:e.seq??null,index:out.sourceRecords.length,path:'$'};files.add(source.file);out.sourceRecords.push({source,event:e});if(e.kind==='source-json')parseOriginal(e.body,source);else record(e,source);}
 function finish(){out.sourceFiles=[...files];out.variantCounts=[...map].filter(([,v])=>v.size>1).map(([key,v])=>({key,variants:[...v.values()]}));out.referenceCandidates=[...refPaths].map(([path,evidence])=>({path,evidence}));out.observedSearches=[...requests.values()].filter(r=>r.type&&r.operation==='search'&&r.parameters.length).map(r=>({path:r.path,evidence:r.events,parameters:r.parameters}));out.requestInventory=[...requests.values()];out.capabilityVsAttempts=[...types.values()].map(t=>({...t,origins:[...t.origins],proposalStatus:t.advertised?'advertised; authorization still required':'not confirmed advertised; verify support and authorization'})).sort((a,b)=>a.type.localeCompare(b.type));out.candidates=out.capabilityVsAttempts.map(t=>({path:t.type,origins:t.origins,advertised:t.advertised,searchAttempts:t.searchAttempts,searchResponses:t.searchResponses,skipped:t.skipped,status:t.proposalStatus}));return out;}
 return {out,map,ingest,finish};
}
export function developerProposal(a,b){const types=new Map();for(const [snapshot,data] of [['A',a],['B',b]])for(const c of data?.candidates||[]){if(!types.has(c.path))types.set(c.path,{path:c.path,snapshots:[]});types.get(c.path).snapshots.push({snapshot,...c});}for(const [snapshot,data] of [['A',a],['B',b]])for(const c of [...(data?.referenceCandidates||[]),...(data?.observedSearches||[])]){if(!types.has(c.path))types.set(c.path,{path:c.path,snapshots:[]});types.get(c.path).snapshots.push({snapshot,...c});}return [...types.values()];}
// All literal occurrences, including object keys, numbers and Boolean values. No preview cap in returned matches.
export function findDeveloper(result,query){const q=String(query).toLowerCase();if(!q)throw Error('Enter a term');const hits=[];
 function match(value,path,source,kind){const s=String(value),lower=s.toLowerCase();let i=0;while((i=lower.indexOf(q,i))>=0){hits.push({source,path,kind,offset:i,context:s.slice(Math.max(0,i-80),i+q.length+80)});i+=q.length;}}
 for(const [name,data] of [['A',result.A],['B',result.B]])for(const row of data?.sourceRecords||[]){const source={snapshot:name,...row.source};walk(row.event,(v,p)=>{if(v&&typeof v==='object'&&!Array.isArray(v))for(const k of Object.keys(v))match(k,p,source,'key');else if(v===null||typeof v!=='object')match(v,p,source,'value');if(typeof v==='string'&&/(?:\.rawBase64|\.responseBodyBase64)$/.test(p)){try{const text=textDecoder.decode(decode(v));match(text,p,source,'decoded-response');}catch(e){hits.push({source,path:p,kind:'decode-error',error:e.message});}}});}return hits;}
