export async function healthcare(path, {method='GET',body,signal}={}) {
  if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//'))throw Error('Invalid service path.');
  const r=await fetch('/api/v1'+path,{method,headers:body?{'content-type':'application/json'}:{},body:body===undefined?undefined:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error',signal});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Private services are not configured yet.');
  const data=await r.json().catch(()=>({error:'Unexpected service response.'}));
  if(!r.ok)throw Error(data.error||'Unable to complete the action.');
  return data;
}
