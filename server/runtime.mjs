import {configuration} from './config.mjs';
import {openDatabase,migrate} from './db.mjs';
import {createApp} from './app.mjs';
import {nodeRequest} from './node-adapter.mjs';
const config=configuration();
let runtime;
async function service(){
  if(!config.configured)return null;
  if(!runtime)runtime=(async()=>{const db=await openDatabase(config);if(!config.production)await migrate(db);return createApp({db,config});})().catch(()=>{runtime=null;throw Error('Healthcare backend unavailable.');});
  return runtime;
}
export async function handler(req,res){
  try{
    const app=await service();
    if(!app){res.writeHead(503,{'content-type':'application/json','cache-control':'no-store'});res.end('{"error":"Private services are not configured yet."}');return;}
    return nodeRequest(req,res,app.handle,config.origin);
  }catch{res.writeHead(503,{'content-type':'application/json','cache-control':'no-store'});res.end('{"error":"Healthcare services are temporarily unavailable."}');}
}
