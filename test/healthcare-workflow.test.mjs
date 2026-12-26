import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase,migrate} from '../server/db.mjs';
import {createApp} from '../server/app.mjs';
import {digest,token,encryption} from '../server/crypto.mjs';
import {configuration} from '../server/config.mjs';
import {runDueJobs} from '../server/automation.mjs';
import {terminology,vocabularyInfo} from '../server/model/mesh.mjs';
import {googleProvider} from '../server/oauth.mjs';

const ORIGIN='http://localhost:5173';
const makeConfig=()=>({production:false,origin:ORIGIN,localDatabase:'memory:',dataKey:randomBytes(32).toString('base64'),adminEmails:['admin@gmail.com'],googleConfigured:true,configured:true,googleClientId:'test-id',googleClientSecret:'test-secret',aiEndpoint:'https://example.test/ai/proxy',aiKey:'test',aiReviewed:true,cronSecret:'test-only-long-automation-secret-123',aiModel:'test-model'});
test('Workflow transaction, permissions, Google state, real persisted Postgres data',async t=>{
 const path=await mkdtemp(join(tmpdir(),'sw-health-test-')),config={...makeConfig(),localDatabase:path};let db=await openDatabase(config);await migrate(db);
 let aiInput,aiCalls=0;const fakeOAuth={redirect:({state,nonce})=>'https://accounts.google.com/o/oauth2/v2/auth?state='+state+'&nonce='+nonce,identity:async(code,v,nonce)=>{assert.ok(v);assert.ok(nonce);if(code!=='valid')throw Error();return{sub:'oauth-sub',email:'newmember@gmail.com',name:'New member',authoritative:true}}};
 let app=createApp({db,config,oauth:fakeOAuth,fetcher:async(url,options)=>{aiCalls++;aiInput=JSON.parse(options.body);return Response.json({data:{choices:[{message:{content:'{"terms":["checkup","annual"]}'}}]}})}});
 async function actor(email,auth=true){const uid=randomUUID(),secret=token();await db.query('INSERT INTO accounts(id,google_sub,email,name,email_authoritative) VALUES($1,$2,$3,$4,$5)',[uid,'fake-'+uid,email,email.split('@')[0],auth]);await db.query('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,$3)',[digest(secret),uid,new Date(Date.now()+864e5).toISOString()]);return{id:uid,cookie:app.sessionCookie+'='+secret,email};}
 const patient=await actor('patient@gmail.com'),family=await actor('family@gmail.com'),stranger=await actor('stranger@gmail.com'),pharm=await actor('pharm@gmail.com'),driver=await actor('driver@gmail.com'),doctor=await actor('doctor@gmail.com'),insurer=await actor('insurer@gmail.com'),admin=await actor('admin@gmail.com'),nonVerified=await actor('other@example.com',false);
 async function call(a,path,method='GET',body,expected=200,origin=ORIGIN,extra={}){
  const h={...extra};if(a)h.cookie=a.cookie;if(method!=='GET'){h.origin=origin;h['content-type']='application/json';}
  const res=await app.handle(new Request(ORIGIN+'/api/v1'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}));
  const j=await res.json();assert.equal(res.status,expected,path+' '+method+' '+JSON.stringify(j));assert.equal(res.headers.get('cache-control'),'no-store');return j;
 }
 try{
 await t.test('anonymous private routes denied and public directory empty',async()=>{await call(null,'/records','GET',undefined,401);await call(null,'/requests','GET',undefined,401);assert.deepEqual((await call(null,'/directory')).partners,[]);assert.equal((await call(null,'/auth/me')).user,null);await call(patient,'/records','POST',{kind:'note'},403,'https://evil.test');});
 await t.test('Google OIDC authorization state is single-use and bound to browser',async()=>{
  const res=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/start'));assert.equal(res.status,303);const target=new URL(res.headers.get('location')),state=target.searchParams.get('state'),cookie=res.headers.getSetCookie()[0].split(';')[0];assert.ok(state);assert.match(res.headers.getSetCookie()[0],/HttpOnly/);
  const wrong=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/callback?state='+state+'&code=valid'));assert.equal(wrong.headers.get('location'),'/login?error=signin');
  const good=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/callback?state='+state+'&code=valid',{headers:{cookie}}));assert.equal(good.headers.get('location'),'/dashboard');assert.equal(good.headers.getSetCookie().length,2);
  const replay=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/callback?state='+state+'&code=valid',{headers:{cookie}}));assert.equal(replay.headers.get('location'),'/login?error=signin');
  const profile=await call({cookie:good.headers.getSetCookie()[1].split(';')[0]},'/auth/me');assert.equal(profile.user.email,'newmember@gmail.com');
  const real=googleProvider(config).redirect({state:'state',nonce:'nonce',verifier:'verifier'});const u=new URL(real);assert.equal(u.hostname,'accounts.google.com');assert.equal(u.searchParams.get('scope'),'openid email profile');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
 });
 let record;
 await t.test('persist encrypted records and search evidence only',async()=>{
  await call(patient,'/records','POST',{kind:'visit',recordDate:'2026-12-01',title:'Annual checkup',text:'SYNTHETIC checkup from December. No clinical findings.',source:'Self-entered',consent:false},400);
  record=await call(patient,'/records','POST',{kind:'visit',recordDate:'2026-12-01',title:'Annual checkup',text:'SYNTHETIC checkup from December. No clinical findings.',source:'Self-entered',consent:true},201);
  const raw=(await db.query('SELECT payload FROM records WHERE id=$1',[record.id])).rows[0].payload;assert.ok(raw.startsWith('v1.'));assert.ok(!raw.includes('SYNTHETIC'));
  assert.equal((await call(patient,'/records')).records[0].title,'Annual checkup');assert.equal((await call(stranger,'/records')).records.length,0);
  assert.equal((await call(patient,'/history/search','POST',{query:'checkup'})).results[0].id,record.id);
  assert.equal((await call(stranger,'/history/search','POST',{query:'checkup'})).results.length,0);
  const ai=await call(patient,'/history/search','POST',{query:'routine checkup',expandWithAI:true});assert.equal(ai.aiUsed,true);assert.equal(ai.results[0].id,record.id);assert.equal(aiCalls,1);assert.ok(!JSON.stringify(aiInput).includes('SYNTHETIC'));assert.ok(!JSON.stringify(aiInput).includes(patient.email));
  await call(patient,'/history/search','POST',{query:'checkup',expandWithAI:false});assert.equal(aiCalls,1);
  await call(stranger,'/records/'+record.id,'PATCH',{title:'steal'},404);
 });
 let share;
 await t.test('real NLM-fitted vocabulary retrieves synonymous records with no external AI',async()=>{
  const info=vocabularyInfo();assert.equal(info.version,'2026');assert.ok(info.descriptors>20000);assert.ok(info.synonyms>100000);
  assert.ok(terminology('high blood pressure').terms.includes('hypertension'));
  const r=await call(patient,'/records','POST',{kind:'note',recordDate:'2026-11-03',title:'SYNTHETIC hypertension note',text:'Synthetic historical reference only.',source:'Test',consent:true},201);
  const result=await call(patient,'/history/search','POST',{query:'high blood pressure',expandWithAI:false});
  assert.equal(result.medicalVocabulary.version,'2026');assert.ok(result.results.some(x=>x.id===r.id));assert.equal(result.aiUsed,false);
  assert.equal((await call(stranger,'/history/search','POST',{query:'high blood pressure'})).results.length,0);
  await call(patient,'/records/'+r.id,'DELETE',{confirm:true});
 });
 await t.test('private encrypted original document is owner-only and can be removed',async()=>{
  const fakePdf=Buffer.from('%PDF-1.4\nSYNTHETIC test document only').toString('base64');
  await call(patient,'/records/'+record.id+'/document','POST',{filename:'synthetic.pdf',mime:'application/pdf',data:fakePdf,consent:true});
  assert.ok((await call(patient,'/records')).records[0].hasDocument);
  const stored=(await db.query('SELECT payload FROM record_documents WHERE record_id=$1',[record.id])).rows[0].payload;
  assert.ok(!stored.includes('SYNTHETIC'));assert.ok(stored.startsWith('v1.'));
  const res=await app.handle(new Request(ORIGIN+'/api/v1/records/'+record.id+'/document',{headers:{cookie:patient.cookie}}));assert.equal(res.status,200);assert.equal(Buffer.from(await res.arrayBuffer()).toString('base64'),fakePdf);
  await call(stranger,'/records/'+record.id+'/document','GET',undefined,404);
  await call(patient,'/records/'+record.id+'/document','POST',{filename:'replacement.pdf',mime:'application/pdf',data:fakePdf,consent:true},409);
  await call(patient,'/records/'+record.id+'/document','DELETE',{confirm:true});
 });
 await t.test('family access is explicit, read-only, email-bound and revocable',async()=>{
  share=await call(patient,'/family/invite','POST',{recordId:record.id,recipientEmail:family.email,days:7,consent:true},201);
  assert.equal((await call(family,'/records')).records.length,0);
  await call(stranger,'/family/accept','POST',{code:share.inviteCode,consent:true},404);
  await call(nonVerified,'/family/accept','POST',{code:share.inviteCode,consent:true},403);
  await call(family,'/family/accept','POST',{code:share.inviteCode,consent:true});
  assert.equal((await call(family,'/records')).records[0].shared,true);await call(family,'/records/'+record.id+'/document','GET',undefined,404);
  assert.equal((await call(family,'/history/search','POST',{query:'annual',owner:patient.id})).results[0].id,record.id);
  await call(family,'/records/'+record.id,'DELETE',{confirm:true},404);
  await call(patient,'/family/revoke','POST',{shareId:share.id});
  assert.equal((await call(family,'/records')).records.length,0);
  await call(family,'/family/accept','POST',{code:share.inviteCode,consent:true},404);
 });
 await t.test('record update, personal reminder, export isolation',async()=>{
  await call(patient,'/records/'+record.id,'PATCH',{title:'Updated annual checkup',kind:'visit',recordDate:'2026-12-01',text:'SYNTHETIC corrected note',source:'Reviewed',consent:true});
  const r=await call(patient,'/reminders','POST',{title:'Review questions',dueAt:'2027-01-03T10:00:00Z'},201);
  await call(stranger,'/reminders/'+r.id,'PATCH',{done:true},404);
  await call(patient,'/reminders/'+r.id,'PATCH',{done:true});
  const exp=await call(patient,'/export');assert.equal(exp.records.length,1);assert.equal(exp.reminders[0].done,true);assert.equal((await call(stranger,'/export')).records.length,0);
 });
 const partners={};
 await t.test('only independently verified partners appear and receive requests',async()=>{
  for(const [a,kind] of [[pharm,'pharmacy'],[driver,'delivery'],[doctor,'doctor'],[insurer,'insurance']]){
   const p=await call(a,'/partners','POST',{kind,name:'SYNTHETIC '+kind,city:'Chandigarh',registration:'TEST-'+kind,website:'https://example.test',evidence:'Test evidence for test only',consent:true},201);partners[kind]=p.id;
   assert.equal((await call(null,'/directory?kind='+kind)).partners.length,0);
   await call(a,'/admin/verify','POST',{partnerId:p.id,status:'verified',reviewNote:'fake',confirm:true},403);
   await call(admin,'/admin/verify','POST',{partnerId:p.id,status:'verified',reviewNote:'Synthetic independent verification test',confirm:true});
   assert.equal((await call(null,'/directory?kind='+kind)).partners.length,1);
  }
  await call(patient,'/admin/partners','GET',undefined,403);
  assert.ok(!(JSON.stringify(await call(admin,'/admin/partners')).includes('SYNTHETIC corrected note')));
 });
 let order;
 await t.test('medicine workflow: consent, verified quote, licensed fulfillment and minimal delivery disclosure',async()=>{
  order=await call(patient,'/requests','POST',{kind:'medicine',partnerId:partners.pharmacy,deliveryPartnerId:partners.delivery,items:'SYNTHETIC ordinary item',delivery:'normal',prescriptionAvailable:true,deliveryConsent:true,consent:true},201);
  assert.equal((await call(stranger,'/requests')).requests.length,0);assert.equal((await call(driver,'/requests')).requests.length,0);
  const step=async(a,action,version,body={},expected=200)=>call(a,'/requests/'+order.id+'/transition','POST',{action,version,...body},expected);
  await step(patient,'quote',0,{itemPaisa:40000},409);
  await step(pharm,'quote',0,{itemPaisa:40000,deliveryPaisa:2000,platformPaisa:3000,note:'Synthetic quote',pharmacistReviewed:false},400);
  await step(pharm,'quote',0,{itemPaisa:40000,deliveryPaisa:2000,platformPaisa:3000,note:'Synthetic quote',pharmacistReviewed:true});
  let p=(await call(patient,'/requests')).requests.find(r=>r.id===order.id);assert.equal(p.quote.totalPaisa,45000);assert.equal(p.status,'quoted');
  await step(patient,'accept_quote',0,{},409);
  await step(patient,'accept_quote',1,{name:'Synthetic recipient',phone:'0000000000',address:'Synthetic address',consent:true,deliveryConsent:true});
  await step(pharm,'confirm_fulfillment',2,{reference:'Synthetic pharmacy receipt',externalConfirmed:true});
  await step(pharm,'ready',3,{reference:'Synthetic tracking reference'});
  const d=(await call(driver,'/requests')).requests[0];assert.equal(d.details.contact.address,'Synthetic address');assert.ok(!JSON.stringify(d).includes('ordinary item'));assert.ok(!('quote' in d));assert.ok(!('response' in d));
  await step(pharm,'picked_up',4,{},409);
  await step(driver,'picked_up',4);await step(driver,'delivered',5,{confirm:true});
  p=(await call(patient,'/requests')).requests.find(r=>r.id===order.id);assert.equal(p.status,'delivered');
  assert.equal((await call(patient,'/requests/'+order.id+'/events')).events.length,7);
 });
 await t.test('real appointment request and provider acknowledgement, participant-only messages',async()=>{
  const c=await call(patient,'/requests','POST',{kind:'consultation',partnerId:partners.doctor,reason:'SYNTHETIC appointment',preferredAt:'2027-02-01T10:00:00Z',mode:'remote',consent:true},201);
  await call(patient,'/requests/'+c.id+'/messages','POST',{text:'test',consent:true},403);
  await call(doctor,'/requests/'+c.id+'/transition','POST',{action:'confirm',version:0,scheduledAt:'2027-02-01T10:00:00Z',instructions:'Synthetic meeting',meetingUrl:'https://example.test/meeting'});
  assert.equal((await call(doctor,'/records')).records.length,0);
  assert.equal((await call(doctor,'/requests/'+c.id+'/clinical-records')).records.length,0);
  await call(doctor,'/requests/'+c.id+'/clinical-records','POST',{recordId:record.id,consent:true},403);
  await call(patient,'/requests/'+c.id+'/clinical-records','POST',{recordId:record.id,consent:true});
  assert.equal((await call(doctor,'/requests/'+c.id+'/clinical-records')).records[0].id,record.id);
  await call(admin,'/requests/'+c.id+'/clinical-records','GET',undefined,404);
  await call(doctor,'/records/'+record.id+'/document','GET',undefined,404);
  await call(patient,'/requests/'+c.id+'/clinical-records','DELETE',{recordId:record.id});
  assert.equal((await call(doctor,'/requests/'+c.id+'/clinical-records')).records.length,0);
  await call(patient,'/requests/'+c.id+'/messages','POST',{text:'Synthetic question',consent:true},201);
  await call(doctor,'/requests/'+c.id+'/messages','POST',{text:'Synthetic response',consent:true},201);
  assert.equal((await call(patient,'/requests/'+c.id+'/messages')).messages.length,2);
  await call(stranger,'/requests/'+c.id+'/messages','GET',undefined,404);
  await call(doctor,'/requests/'+c.id+'/transition','POST',{action:'complete',version:1,confirm:true});
  await call(patient,'/requests/'+c.id+'/messages','POST',{text:'after close',consent:true},409);
 });
 await t.test('insurance enquiry gets real provider reply rather than simulated purchase',async()=>{
  const c=await call(patient,'/requests','POST',{kind:'insurance',partnerId:partners.insurance,question:'Synthetic insurance request',consent:true},201);
  await call(insurer,'/requests/'+c.id+'/transition','POST',{action:'respond',version:0,note:'Synthetic information',officialLink:'https://example.test/policy'});
  assert.equal((await call(patient,'/requests')).requests.find(x=>x.id===c.id).status,'responded');
  await call(patient,'/requests/'+c.id+'/transition','POST',{action:'close',version:1});
 });
 await t.test('durable automation processes actual events and due reminders exactly once; admin aggregates only',async()=>{
  const due=await call(patient,'/reminders','POST',{title:'Synthetic due reminder',dueAt:'2020-01-01T00:00:00Z'},201);
  await call(null,'/automation/run','GET',undefined,403);
  const res=await app.handle(new Request(ORIGIN+'/api/v1/automation/run',{headers:{authorization:'Bearer '+config.cronSecret}}));assert.equal(res.status,200);const firstRun=await res.json();assert.ok(firstRun.completed>=1);
  const second=await runDueJobs(db);assert.equal(second.completed,0);
  const notes=await call(patient,'/notifications');assert.ok(notes.notifications.some(x=>x.resource_id===due.id&&x.kind==='reminder_due'));
  assert.equal(notes.notifications.filter(x=>x.resource_id===due.id).length,1);
  await call(stranger,'/notifications/read','POST',{id:notes.notifications[0].id},404);
  await call(patient,'/notifications/read','POST',{id:notes.notifications[0].id});
  const ops=await call(admin,'/admin/operations');assert.ok(ops.jobs.length>0);assert.ok(ops.requests.length>0);assert.ok(!JSON.stringify(ops).includes('SYNTHETIC'));
  await call(doctor,'/admin/operations','GET',undefined,403);assert.equal((await call(admin,'/records')).records.length,0);
 });
 await t.test('restart persistence and suspension prevent new actions',async()=>{
  await db.close();db=await openDatabase(config);app=createApp({db,config,oauth:fakeOAuth});assert.equal((await call(patient,'/records')).records[0].title,'Updated annual checkup');
  const found=(await call(patient,'/requests')).requests.find(x=>x.id===order.id);assert.equal(found.status,'delivered');
  await call(admin,'/admin/verify','POST',{partnerId:partners.pharmacy,status:'suspended',reviewNote:'Test suspension',confirm:true});
  assert.deepEqual((await call(null,'/directory?kind=pharmacy')).partners,[]);
  await call(patient,'/requests','POST',{kind:'medicine',partnerId:partners.pharmacy,items:'synthetic',delivery:'pickup',consent:true},400);
 });
 await t.test('record deletion cascades invite; session logout invalidates token',async()=>{
  await call(patient,'/records/'+record.id,'DELETE',{confirm:true});assert.equal((await call(patient,'/records')).records.length,0);
  await call(patient,'/auth/logout','POST',{});await call(patient,'/records','GET',undefined,401);
 });
 }finally{await db.close();await rm(path,{recursive:true,force:true});}
});
test('encryption binds record context and rejects tampering',()=>{const e=encryption(randomBytes(32).toString('base64')),v=e.seal({x:'private'},'record:A');assert.equal(e.open(v,'record:A').x,'private');assert.throws(()=>e.open(v,'record:B'));});
test('production fails closed when DB or live authorization absent',()=>{assert.equal(configuration({NODE_ENV:'production',APP_ORIGIN:'https://example.test',GOOGLE_CLIENT_ID:'x',GOOGLE_CLIENT_SECRET:'y',SWASTHYA_LOCAL_DB:'memory:',SWASTHYA_DATA_KEY:randomBytes(32).toString('base64'),SWASTHYA_LIVE_ENABLED:'true'}).configured,false);assert.equal(configuration({NODE_ENV:'production',APP_ORIGIN:'https://example.test',DATABASE_URL:'postgres://example',SWASTHYA_DATA_KEY:randomBytes(32).toString('base64')}).configured,false);});

test('hosted pilot requires an explicit allowlist and cannot enable live simultaneously',()=>{const env={NODE_ENV:'production',APP_ORIGIN:'https://test.example',DATABASE_URL:'postgres://example',SWASTHYA_DATA_KEY:randomBytes(32).toString('base64'),SWASTHYA_PILOT_ENABLED:'true'};assert.equal(configuration(env).configured,false);assert.equal(configuration({...env,SWASTHYA_AUTH_ALLOWED_EMAILS:'allowed@gmail.com'}).configured,true);assert.equal(configuration({...env,SWASTHYA_AUTH_ALLOWED_EMAILS:'allowed@gmail.com',SWASTHYA_LIVE_ENABLED:'true'}).configured,false)});
test('pilot denies unrelated Google identity and previously issued session',async()=>{const config={...makeConfig(),pilot:true,authAllowedEmails:['allowed@gmail.com']};const db=await openDatabase(config);try{await migrate(db);const app=createApp({db,config,oauth:{redirect:({state})=>'https://accounts.google.com/o/oauth2/v2/auth?state='+state,identity:async()=>({sub:'unrelated',email:'unrelated@gmail.com',name:'Unrelated',authoritative:true})}});const start=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/start'));const state=new URL(start.headers.get('location')).searchParams.get('state');const cookie=start.headers.getSetCookie()[0].split(';')[0];const callback=await app.handle(new Request(ORIGIN+'/api/v1/auth/google/callback?state='+state+'&code=valid',{headers:{cookie}}));assert.equal(callback.headers.get('location'),'/login?error=signin');assert.equal((await db.query('SELECT count(*)::int AS n FROM accounts')).rows[0].n,0);const uid=randomUUID(),secret=token();await db.query('INSERT INTO accounts(id,google_sub,email,name,email_authoritative) VALUES($1,$2,$3,$4,$5)',[uid,'unrelated','unrelated@gmail.com','Unrelated',true]);await db.query('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,$3)',[digest(secret),uid,new Date(Date.now()+864e5).toISOString()]);const result=await app.handle(new Request(ORIGIN+'/api/v1/records',{headers:{cookie:app.sessionCookie+'='+secret}}));assert.equal(result.status,401)}finally{await db.close()}});
