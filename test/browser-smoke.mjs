// Uses the built site, real same-origin HTTP adapter, real ephemeral Postgres
// and synthetic accounts with server-generated opaque sessions. No production
// patient data, provider API, external requests, or fake sign-in endpoint.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {openDatabase,migrate} from '../server/db.mjs';
import {createApp} from '../server/app.mjs';
import {nodeRequest} from '../server/node-adapter.mjs';
import {digest,token} from '../server/crypto.mjs';
const v=JSON.parse(await readFile('vercel.json','utf8'));
const headers=Object.fromEntries(v.headers[0].headers.map(({key,value})=>[key,value]));
const root=resolve('dist'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.gz':'application/gzip','.wasm':'application/wasm'};
let app,local;
const server=createServer(async(req,res)=>{
 if(req.url.startsWith('/api/v1/'))return nodeRequest(req,res,app.handle,local);
 try{
  assert.equal(req.method,'GET');const url=new URL(req.url,local);
  let file=resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+'/')&&file!==root)throw Error();
  if(!extname(file)||url.pathname==='/')file=resolve(root,'index.html');
  const content=await readFile(file);res.writeHead(200,{...headers,'content-type':types[extname(file)]||'application/octet-stream'});res.end(content);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));local='http://127.0.0.1:'+server.address().port;
const config={production:false,origin:local,localDatabase:'memory:',dataKey:randomBytes(32).toString('base64'),adminEmails:['admin@gmail.com'],googleConfigured:false,configured:true,aiReviewed:false};
const db=await openDatabase(config);await migrate(db);app=createApp({db,config});
async function actor(email){const uid=randomUUID(),secret=token();await db.query('INSERT INTO accounts(id,google_sub,email,name,email_authoritative) VALUES($1,$2,$3,$4,true)',[uid,'fixture-'+uid,email,email.split('@')[0]]);await db.query('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,$3)',[digest(secret),uid,new Date(Date.now()+864e5).toISOString()]);return{id:uid,secret,email}}
const patient=await actor('fixturepatient@gmail.com'),family=await actor('fixturefamily@gmail.com'),pharmacy=await actor('fixturepharmacy@gmail.com'),doctor=await actor('fixturedoctor@gmail.com'),admin=await actor('admin@gmail.com');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote']});
const artifact=process.env.QA_SCREENSHOTS_DIR;if(artifact)await mkdir(artifact,{recursive:true});
const external=[],errors=[],requests=[];
async function context(a=null,viewport={width:1440,height:900}){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1});if(a)await ctx.addCookies([{name:app.sessionCookie,value:a.secret,url:local,httpOnly:true,sameSite:'Lax'}]);
 await ctx.route('**/*',r=>{const url=new URL(r.request().url());if(url.origin===local||url.protocol==='blob:'||url.protocol==='data:'){requests.push(url.pathname);return r.continue()}external.push(url.origin);return r.abort()});const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));return{ctx,page}
}
const noOverflow=async page=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
async function shot(page,name){if(artifact)await page.screenshot({path:artifact+'/'+name+'.png',fullPage:true,animations:'disabled'});}
try{
 const anon=await context();await anon.page.goto(local);await anon.page.getByRole('heading',{name:/Healthcare, closer to home/}).waitFor();await noOverflow(anon.page);await shot(anon.page,'home-desktop');
 assert.equal(await anon.page.getByText('Public product preview',{exact:false}).count(),0);
 await anon.page.goto(local+'/dashboard');await anon.page.getByRole('heading',{name:/Sign in to access/}).waitFor();
 await anon.page.goto(local+'/login');await anon.page.getByText(/Google sign-in is not available/).waitFor();
 await anon.page.goto(local+'/marketplace');await anon.page.getByRole('heading',{name:'No verified partners here yet.'}).waitFor();
 const p=await context(patient);await p.page.goto(local+'/dashboard');await p.page.getByRole('heading',{name:/Welcome, fixturepatient/}).waitFor();await noOverflow(p.page);await shot(p.page,'dashboard');
 await p.page.getByRole('navigation').getByRole('link',{name:'Records',exact:true}).click();await p.page.getByRole('button',{name:'Add record'}).click();
 await p.page.getByLabel('Record title').fill('SYNTHETIC annual checkup');await p.page.getByLabel('Record type').selectOption('visit');await p.page.getByLabel('Record text or reviewed document summary').fill('Synthetic annual checkup, browser test only.');await p.page.getByText('I am authorized to store this information',{exact:false}).click();await p.page.getByRole('button',{name:'Save record'}).click();await p.page.getByRole('heading',{name:'SYNTHETIC annual checkup'}).waitFor();
 await p.page.reload();await p.page.getByRole('heading',{name:'SYNTHETIC annual checkup'}).waitFor();await p.page.getByLabel('Search health history').fill('checkup');await p.page.getByRole('button',{name:'Search',exact:true}).click();await p.page.getByText(/Matched: checkup/).waitFor();
 // Actual OCR through the same origin static worker; only invented sample text.
 await p.page.goto(local+'/reports');const png=await p.page.evaluate(()=>{const c=document.createElement('canvas');c.width=1000;c.height=290;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1000,290);x.fillStyle='#000';x.font='bold 50px sans-serif';x.fillText('SYNTHETIC TEST REPORT',30,100);x.font='36px sans-serif';x.fillText('No real patient information',30,200);return c.toDataURL('image/png')});
 await p.page.getByLabel('Choose report image').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')});await p.page.getByRole('button',{name:'Extract text'}).click();await p.page.getByLabel('Review and correct extracted text').waitFor({timeout:90000});assert.match(await p.page.getByLabel('Review and correct extracted text').inputValue(),/SYNTHETIC TEST REPORT/i);await p.page.getByRole('button',{name:'Use corrected text in record'}).click();await p.page.getByLabel('Record title').fill('SYNTHETIC OCR report');await p.page.getByText('I am authorized to store this information',{exact:false}).click();await p.page.getByRole('button',{name:'Save record'}).click();await p.page.getByRole('heading',{name:'SYNTHETIC OCR report'}).waitFor();await shot(p.page,'reports');
 await p.page.getByRole('navigation').getByRole('link',{name:'Family',exact:true}).click();await p.page.getByLabel('Choose your record').selectOption({label:'SYNTHETIC annual checkup'});await p.page.getByLabel("Recipient's Google email").fill(family.email);await p.page.getByText('I consent to sharing this particular record',{exact:false}).click();await p.page.getByRole('button',{name:'Create private invite'}).click();await p.page.locator('.hc-invite code').waitFor();const code=await p.page.locator('.hc-invite code').textContent();
 const f=await context(family);await f.page.goto(local+'/family');await f.page.getByText('No active shared records.',{exact:true}).waitFor();await f.page.getByLabel('Private invitation code').fill(code);await f.page.getByText('I agree to access only',{exact:false}).click();await f.page.getByRole('button',{name:'Accept invitation'}).click();await f.page.getByText(/SYNTHETIC annual checkup · fixturepatient/).waitFor();await shot(f.page,'family');
 await p.page.getByRole('button',{name:'Revoke',exact:true}).click();await p.page.getByText('Access revoked.',{exact:true}).waitFor();await f.page.reload();await f.page.getByText('No active shared records.',{exact:true}).waitFor();
 // Seed verified providers through the actual authenticated API in this synthetic database.
 async function api(a,path,body){const resp=await fetch(local+'/api/v1'+path,{method:'POST',headers:{cookie:app.sessionCookie+'='+a.secret,origin:local,'content-type':'application/json'},body:JSON.stringify(body)});const data=await resp.json();assert.ok(resp.ok,JSON.stringify(data));return data}
 for(const [a,k] of [[pharmacy,'pharmacy'],[doctor,'doctor']]){const v=await api(a,'/partners',{kind:k,name:'SYNTHETIC '+k,city:'Chandigarh',registration:'TEST-'+k,website:'https://example.test',evidence:'Synthetic evidence',consent:true});await api(admin,'/admin/verify',{partnerId:v.id,status:'verified',reviewNote:'Synthetic verification',confirm:true});}
 await p.page.goto(local+'/pharmacy');await p.page.getByRole('heading',{name:'SYNTHETIC pharmacy'}).waitFor();await p.page.getByRole('button',{name:'Request quote'}).click();await p.page.getByLabel('Medicines or items to ask the pharmacist about').fill('SYNTHETIC item');await p.page.getByLabel('Delivery preference').selectOption('pickup');await p.page.getByText('Share only the details in this request',{exact:false}).click();await p.page.getByRole('button',{name:'Send request'}).click();await p.page.getByText(/Request saved and sent/).waitFor();
 const provider=await context(pharmacy);await provider.page.goto(local+'/requests');await provider.page.getByRole('heading',{name:'Medicine request'}).waitFor();await provider.page.getByRole('button',{name:'Send verified quote'}).click();await provider.page.getByLabel('Pharmacy amount (₹)').fill('400');await provider.page.getByLabel('Quote details and availability').fill('Synthetic quote');await provider.page.getByText('I am authorized by the licensed pharmacy',{exact:false}).click();await provider.page.getByRole('button',{name:'Confirm status action'}).click();await provider.page.getByText('Quoted',{exact:true}).waitFor();
 await p.page.goto(local+'/requests');await p.page.getByText('Quoted',{exact:true}).waitFor();await p.page.getByRole('button',{name:'Accept quote request'}).click();await p.page.getByText('I understand this approves a quote request only',{exact:false}).click();await p.page.getByRole('button',{name:'Confirm status action'}).click();await p.page.getByText('Accepted',{exact:true}).waitFor();await shot(p.page,'requests');
 // Register and verify the doctor through real API, then test actual patient-to-doctor UI access.
 await p.page.goto(local+'/doctors');await p.page.getByRole('heading',{name:'SYNTHETIC doctor'}).waitFor();await p.page.getByRole('button',{name:'Request information'}).click();
 await p.page.getByLabel('Reason for requesting an appointment').fill('Synthetic consultation request');await p.page.getByLabel('Preferred date and time').fill('2027-02-01T10:00');await p.page.getByLabel('Consultation mode').selectOption('remote');await p.page.getByText('Share only the details in this request',{exact:false}).click();await p.page.getByRole('button',{name:'Send request'}).click();await p.page.getByText(/Request saved and sent/).waitFor();
 const doc=await context(doctor);await doc.page.goto(local+'/requests');await doc.page.getByRole('heading',{name:'Consultation request'}).waitFor();await doc.page.getByRole('button',{name:'Confirm appointment'}).click();await doc.page.getByLabel('Scheduled date/time').fill('2027-02-01T11:00');await doc.page.getByLabel('Patient instructions').fill('Synthetic doctor-confirmed consultation');await doc.page.getByRole('button',{name:'Confirm status action'}).click();await doc.page.getByText('Confirmed',{exact:true}).waitFor();
 await p.page.goto(local+'/requests');await p.page.getByRole('heading',{name:'Consultation request'}).waitFor();await p.page.getByRole('button',{name:'Clinical record access'}).click();await p.page.getByLabel('Choose your record').selectOption({label:'SYNTHETIC annual checkup'});await p.page.getByText('Share this exact record text read-only',{exact:false}).click();await p.page.getByRole('button',{name:'Grant record access'}).click();await p.page.getByText('Record access granted to this consultation.',{exact:true}).waitFor();
 await doc.page.reload();await doc.page.getByRole('button',{name:'Clinical record access'}).click();await doc.page.getByText(/SYNTHETIC annual checkup/).waitFor();await shot(doc.page,'doctor-access');
 await doc.page.goto(local+'/health-profile');await doc.page.getByText("No records yet. Add your first record when you're ready.",{exact:true}).waitFor();
 const adminPage=await context(admin);await adminPage.page.goto(local+'/admin');await adminPage.page.getByRole('heading',{name:'Provider verification.'}).waitFor();await adminPage.page.getByRole('heading',{name:'Operational workflow'}).waitFor();await adminPage.page.getByText('SYNTHETIC pharmacy',{exact:true}).waitFor();assert.equal(await adminPage.page.getByText('SYNTHETIC annual checkup',{exact:true}).count(),0);await shot(adminPage.page,'admin');
 await doc.page.goto(local+'/admin');await doc.page.getByText('Administrator access is required.',{exact:true}).waitFor();

 await p.page.setViewportSize({width:390,height:844});await p.page.goto(local+'/dashboard');await p.page.getByRole('heading',{name:/Welcome, fixturepatient/}).waitFor();await noOverflow(p.page);await shot(p.page,'dashboard-mobile');await p.page.getByRole('button',{name:'Open navigation'}).click();await p.page.getByRole('navigation').getByRole('link',{name:'Family',exact:true}).click();await p.page.getByRole('heading',{name:/Care together/}).waitFor();await noOverflow(p.page);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(requests.includes('/ocr/worker.min.js'));assert.ok(requests.includes('/api/v1/records'));assert.ok(requests.includes('/api/v1/requests'));
 console.log('Chromium passed: responsive UI, protected routes, real database-backed record save/reload/search, same-origin OCR, family invite/accept/revoke and verified pharmacy quote/accept through real HTTP API. No external requests or browser errors.');
}finally{await browser.close();await new Promise(ok=>server.close(ok));await db.close();}
