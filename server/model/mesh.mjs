import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
let model;
export const normalize=(s)=>String(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ')||'';
function load(){
 if(model)return model;
 try{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('./mesh-retrieval.json.gz',import.meta.url))).toString('utf8'));
  if(data.descriptors.length<10000||!data.version||!data.idf)throw Error('Invalid vocabulary');
  const index=new Map(),byId=new Map();
  for(const row of data.descriptors){
   byId.set(row[0],row);
   for(const a of row[2]){if(!index.has(a))index.set(a,row[0]);else if(index.get(a)!==row[0])index.set(a,null);}
  }
  model={data,index,byId};return model;
 }catch{return null;}
}
export function vocabularyInfo(){const m=load();return m?{source:m.data.source,version:m.data.version,descriptors:m.data.descriptors.length,synonyms:m.data.descriptors.reduce((n,r)=>n+r[2].length,0),algorithm:m.data.algorithm}:null;}
export function terminology(query){
 const m=load();if(!m)return {terms:[],concepts:[],version:null};
 const words=normalize(query).split(' ').filter(Boolean).slice(0,30),found=new Set(),matched=new Set();
 for(let i=0;i<words.length;i++){
  for(let n=Math.min(8,words.length-i);n>0;n--){
   const phrase=words.slice(i,i+n).join(' '),did=m.index.get(phrase);
   if(did){found.add(did);matched.add(phrase);i+=n-1;break;}
  }
  if(found.size>=6)break;
 }
 const concepts=[...found].map(id=>{const r=m.byId.get(id);return {id,name:r[1]};});
 // Equivalent preferred-concept terms only; never infer diagnoses, relations,
 // drug safety or treatment. Long exact terms are preferred over broad words.
 const terms=[...new Set([...found].flatMap(id=>{const r=m.byId.get(id);return [normalize(r[1]),...r[2].filter(a=>a.length>=4&&a.split(' ').length<=5).sort((a,b)=>a.length-b.length).slice(0,10)];}))].filter(a=>a&&!matched.has(a)).slice(0,24);
 return {terms,concepts,version:m.data.version};
}
export function weight(term){
 const m=load();if(!m)return 1;
 const words=normalize(term).split(' ').filter(Boolean);if(!words.length)return 1;
 return Math.max(1,Math.min(6,words.reduce((a,w)=>a+(m.data.idf[w]||1),0)/words.length));
}
export function containsTerm(text,term){const needle=normalize(term);return !!needle&&(' '+normalize(text)+' ').includes(' '+needle+' ');}
