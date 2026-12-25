// Build first (npm run build). Test production output and Vercel-style static
// headers using a local-only HTTP server. No real account or medical file.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, extname} from 'node:path';
const config=JSON.parse(await readFile('vercel.json','utf8'));
const headers=Object.fromEntries(config.headers[0].headers.map(({key,value})=>[key,value]));
const root=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.gz':'application/gzip','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
 try {
  assert.equal(req.method,'GET');
  const url=new URL(req.url,'http://local');
  let file=resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+'/')&&file!==root){res.writeHead(404);res.end();return;}
  if(url.pathname==='/'||config.rewrites.some(x=>x.source===url.pathname))file=resolve(root,'index.html');
  const content=await readFile(file);
  res.writeHead(200,{...headers,'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(content);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const local='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
const artifactDir=process.env.QA_SCREENSHOTS_DIR;
try{
 if(artifactDir)await mkdir(artifactDir,{recursive:true});
 const external=[],requests=[],errors=[];
 const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
 await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===local){requests.push(url.pathname);return route.continue();}
   external.push(url.origin);return route.abort();
 });
 const page=await context.newPage();
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(local);
 await page.getByRole('heading',{name:'Your health. In your hands.'}).waitFor();
 assert.equal(await page.locator('a[href="/login"],a[href="/signup"]').count(),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(artifactDir)await page.screenshot({path:artifactDir+'/swasthya-desktop.png',fullPage:true,animations:"disabled"});
 await page.getByRole('link',{name:'Explore the workspace'}).click();
 await page.getByRole('heading',{name:'A clearer health timeline'}).waitFor();
 await page.getByRole('button',{name:'Mark sample reminder done'}).click();
 await page.getByText('Sample reminder marked done.').waitFor();
 await page.getByRole('button',{name:'Reset sample reminder'}).click();
 await page.getByText('Sample reminder pending.').waitFor();
 await page.getByRole('navigation').getByRole('link',{name:'Family',exact:true}).click();
 await page.getByRole('button',{name:'Allow sample access'}).click();
 await page.getByRole('heading',{name:'Sample document visible'}).waitFor();
 await page.getByRole('button',{name:'Revoke sample access'}).click();
 await page.getByRole('heading',{name:'Access is private'}).waitFor();
 await page.getByRole('navigation').getByRole('link',{name:'Clinicians',exact:true}).click();
 await page.getByRole('button',{name:'Mark sample review complete'}).click();
 await page.getByText('Example status updated. No patient was notified.').waitFor();
 await page.getByRole('button',{name:'Reset sample review'}).click();
 await page.getByRole('heading',{name:"A clinician's workflow, in preview."}).waitFor();
 if(artifactDir)await page.screenshot({path:artifactDir+'/swasthya-clinicians.png',fullPage:true,animations:"disabled"});
 await page.getByRole('navigation').getByRole('link',{name:'Care directory',exact:true}).click();
 await page.getByRole('heading',{name:'Find a healthcare provider.'}).waitFor();
 const links=await page.getByRole('link',{name:'Open official resource'}).evaluateAll(nodes=>nodes.map(x=>x.href));
 assert.deepEqual(links,['https://nhpr.abdm.gov.in/home','https://hem.nha.gov.in/search','https://abdm.gov.in/UHI']);
 await page.getByRole('navigation').getByRole('link',{name:'Report reader',exact:true}).click();
 await page.getByRole('heading',{name:'Turn a report image into readable text.'}).waitFor();
 // Render test text into a synthetic image. This is not a medical report.
 const dataUri=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=450;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1200,450);x.fillStyle='#000';x.font='bold 58px sans-serif';x.fillText('SYNTHETIC SAMPLE REPORT',50,100);x.font='42px sans-serif';x.fillText('Example document for testing only',50,205);x.fillText('No real patient data',50,310);return c.toDataURL('image/png');});
 await page.getByLabel('Select report image').setInputFiles({name:'synthetic-sample.png',mimeType:'image/png',buffer:Buffer.from(dataUri.split(',')[1],'base64')});
 await page.getByRole('button',{name:'Read image'}).click();
 await page.getByText(/SYNTHETIC SAMPLE REPORT/).waitFor({timeout:100000});
 assert.ok(requests.includes('/ocr/worker.min.js'));
 assert.ok(requests.includes('/ocr/tesseract-core-lstm.wasm.js'));
 assert.ok(requests.includes('/ocr/eng.traineddata.gz'));
 assert.deepEqual(external,[]);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 if(artifactDir)await page.screenshot({path:artifactDir+'/swasthya-reader.png',fullPage:true,animations:"disabled"});
 await page.getByRole('button',{name:'Clear'}).click();
 await page.getByText('Extracted text will appear here.').waitFor();
 await page.getByRole('button',{name:'Use a synthetic sample image'}).click();
 await page.getByText('synthetic-sample.png',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Read image'}).click();
 await page.getByText(/SYNTHETIC SAMPLE REPORT/).waitFor({timeout:100000});
 await page.getByRole('button',{name:'Clear'}).click();
 for(const path of ['/login','/signup','/test-upload']){await page.goto(local+path);await page.waitForURL(local+'/');}
 for(const path of ['/profile','/prescriptions','/appointment','/clinical-chat','/symptoms']){await page.goto(local+path);await page.getByRole('heading',{name:'Verified clinical features are not available yet.'}).waitFor();}
 await page.goto(local+'/emergency');
 assert.equal(await page.getByRole('link',{name:'Call 112'}).getAttribute('href'),'tel:112');
 // Never click emergency dial or contact third-party services.
 await page.goto(local+'/privacy');
 await page.getByRole('heading',{name:'Your privacy in this preview.'}).waitFor();
 await page.setViewportSize({width:390,height:844});
 await page.goto(local);
 await page.getByRole('heading',{name:'Your health. In your hands.'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('button',{name:'Open navigation'}).click();
 await page.getByRole('navigation').getByRole('link',{name:'Report reader',exact:true}).click();
 await page.getByRole('heading',{name:'Turn a report image into readable text.'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.goto(local);
 if(artifactDir)await page.screenshot({path:artifactDir+'/swasthya-mobile.png',fullPage:true,animations:"disabled"});
 assert.deepEqual(external,[]);
 assert.deepEqual(errors,[]);
 assert.equal(requests.some(x=>x.startsWith('/api/')),false);
 console.log('Production Chromium smoke passed: desktop/mobile, all public navigation, auth removed, synthetic timeline/family/clinician interactions, official links, real local OCR with same-origin assets and CSP, text clear, private routes fail closed, no storage/API/external requests or page errors.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
