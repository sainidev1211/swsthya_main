export async function nodeRequest(req,res,handler,origin){
  try{
    const data=[];
    const limit=/^\/api\/v1\/records\/[a-f0-9-]+\/document(?:\?|$)/i.test(req.url||'')?3000000:130000;
    if(!['GET','HEAD'].includes(req.method)){
      if(req.body!==undefined&&req.body!==null){
        const body=typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body:JSON.stringify(req.body);
        if(Buffer.byteLength(body)>limit){res.writeHead(413,{'content-type':'application/json','cache-control':'no-store'});res.end('{"error":"Request too large."}');return;}
        data.push(Buffer.from(body));
      }else{
        let size=0;
        for await(const chunk of req){size+=chunk.length;if(size>limit){res.writeHead(413,{'content-type':'application/json','cache-control':'no-store'});res.end('{"error":"Request too large."}');return;}data.push(chunk);}
      }
    }
    if(!req.url?.startsWith('/api/v1/')||req.url.startsWith('//')){res.writeHead(404);res.end();return;}
    const request=new Request(new URL(req.url,origin),{method:req.method,headers:req.headers,body:data.length?Buffer.concat(data):undefined});
    const response=await handler(request);
    res.statusCode=response.status;
    for(const [k,v] of response.headers){if(k!=='set-cookie')res.setHeader(k,v);}
    const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500,{'content-type':'application/json','cache-control':'no-store'});res.end('{"error":"The request could not be completed."}');}
}
