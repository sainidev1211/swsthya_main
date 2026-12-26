import http from 'node:http';
import {handler} from './runtime.mjs';
const port=Number(process.env.SWASTHYA_API_PORT||5100);
let working=false;
// The embedded local database is owned by this API process. Drain the same durable
// SQL queue over its protected loopback endpoint, not a second PGlite process.
async function tick(){
  if(working||!process.env.CRON_SECRET)return;
  working=true;
  try{
    const response=await fetch(`http://127.0.0.1:${port}/api/v1/automation/run`,{headers:{authorization:`Bearer ${process.env.CRON_SECRET}`},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Workflow run failed');
    const {completed,skipped}=await response.json();
    if(completed||skipped)console.log('Care workflow jobs completed:',completed,'skipped:',skipped);
  }catch{console.error('Workflow queue unavailable; pending jobs remain for retry.');}
  finally{working=false;}
}
const server=http.createServer(handler);
server.listen(port,'127.0.0.1',()=>{console.log('Swasthya private API running on loopback port '+port);if(process.env.CRON_SECRET){console.log('Durable local care automation enabled (30s).');void tick();}});
const timer=setInterval(tick,30000);timer.unref();
server.on('close',()=>clearInterval(timer));
