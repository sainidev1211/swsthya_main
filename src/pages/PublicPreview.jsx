import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Activity, ArrowRight, CalendarDays, Check, CheckCircle2, ChevronRight, Clock, ExternalLink, FileText, FolderOpen, HeartPulse, Hospital, LockKeyhole, Menu, ShieldCheck, Stethoscope, UsersRound, X, AlertTriangle, UploadCloud, Loader2 } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import logo from '../assets/logo.jpg';
import './PublicPreview.css';

const NAV = [['Overview','/'],['Health timeline','/health-profile'],['Report reader','/reports'],['Care directory','/doctors'],['Family','/family'],['Clinicians','/clinicians']];
const OFFICIAL = [
  {name:'National Healthcare Providers Registry',description:'Verify healthcare professionals and facilities via the official ABDM registry.',href:'https://nhpr.abdm.gov.in/home',source:'National Health Authority · Government of India',icon:Stethoscope},
  {name:'AB PM-JAY hospital search',description:'Find empanelled hospitals by location and specialty. Check eligibility directly with the provider.',href:'https://hem.nha.gov.in/search',source:'National Health Authority · Government of India',icon:Hospital},
  {name:'Unified Health Interface',description:'Explore the official digital health ecosystem and supported provider discovery services.',href:'https://abdm.gov.in/UHI',source:'Ayushman Bharat Digital Mission',icon:HeartPulse}
];
const TIMELINE = [
  {title:'Annual check-up',type:'Visit',date:'Sample · 12 Dec',detail:'Consultation summary ready for review'},
  {title:'Routine lab report',type:'Document',date:'Sample · 4 Dec',detail:'Original report available; clinician review required'},
  {title:'Follow-up reminder',type:'Reminder',date:'Sample · 18 Dec',detail:'A personal scheduling task, not a treatment recommendation'}
];

function DemoTag(){return <span className="sp-tag"><span/> Interactive preview · synthetic data</span>;}
function ButtonLink({to,children,secondary=false}){return <Link className={'sp-button '+(secondary?'sp-secondary':'')} to={to}>{children}<ArrowRight size={18}/></Link>;}
function Heading({eyebrow,title,description}){return <div className="sp-heading"><span className="sp-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>;}
function Notice({children}){return <div className="sp-notice"><ShieldCheck size={20}/><span>{children}</span></div>;}
function ResourceCard({item}){const Icon=item.icon;return <article className="sp-card sp-resource"><div className="sp-icon"><Icon size={25}/></div><span className="sp-eyebrow">{item.source}</span><h3>{item.name}</h3><p>{item.description}</p><a href={item.href} target="_blank" rel="noopener noreferrer" className="sp-link">Open official resource <ExternalLink size={15}/></a></article>;}
function TimelineRows(){return <div className="sp-rows">{TIMELINE.map((item,index)=><div className="sp-row" key={item.title}><div className="sp-mini-icon">{index===0?<Stethoscope size={19}/>:index===1?<FileText size={19}/>:<Clock size={19}/>}</div><div><strong>{item.title}</strong><small>{item.detail}</small></div><span className="sp-row-label">{item.date}</span></div>)}</div>;}
function Home(){return <>
  <section className="sp-hero">
    <div className="sp-hero-copy">
      <span className="sp-kicker"><span className="sp-dot"/> A smarter way to organize healthcare</span>
      <h1>Your health.<br/> <em>In your hands.</em></h1>
      <p>One thoughtful place to understand your documents, organize a health history and navigate trusted healthcare resources. Explore the experience without creating an account.</p>
      <div className="sp-cta"><ButtonLink to="/health-profile">Explore the workspace</ButtonLink><ButtonLink secondary to="/reports">Try the report reader</ButtonLink></div>
      <div className="sp-trust"><span><ShieldCheck size={17}/> Privacy-first preview</span><span><CheckCircle2 size={17}/> No account required</span></div>
    </div>
    <div className="sp-hero-visual">
      <div className="sp-orbit sp-orbit-one"/><div className="sp-orbit sp-orbit-two"/>
      <div className="sp-visual-card">
        <div className="sp-preview-top"><div className="sp-preview-person"><div className="sp-avatar"><HeartPulse size={27}/></div><div><b>Health workspace</b><small>Sample dashboard</small></div></div><span className="sp-chip">PREVIEW</span></div>
        <div className="sp-visual-main"><div><small>YOUR HEALTH TIMELINE</small><h2>Everything in<br/>one place.</h2></div><div className="sp-visual-illustration"><Activity size={49} strokeWidth={1.7}/></div></div>
        <div className="sp-stat-grid"><div><FolderOpen size={21}/><b>Documents</b><span>Organize information</span></div><div><CalendarDays size={21}/><b>Care planning</b><span>Prepare for your visit</span></div></div>
        <TimelineRows/>
      </div>
      <div className="sp-float"><ShieldCheck size={22}/><div><b>Document reader</b><small>Processed in your browser</small></div></div>
    </div>
  </section>
  <section className="sp-section"><div className="sp-section-intro"><span className="sp-eyebrow">WHAT YOU CAN EXPLORE</span><h2>A connected health experience</h2><p>Practical tools today, a clear view of the care workflows we are building.</p></div>
    <div className="sp-grid three">
      {[
        {icon:FileText,title:'Read health documents',text:'Extract readable text from an image, privately in your browser. Review the original with a clinician.',to:'/reports',label:'Available now'},
        {icon:FolderOpen,title:'Personal health timeline',text:'See how visits, records and reminders could be arranged in one consistent workspace.',to:'/health-profile',label:'Interactive preview'},
        {icon:Stethoscope,title:'Find health professionals',text:'Use official Indian healthcare registries and provider discovery resources.',to:'/doctors',label:'Official links'},
        {icon:UsersRound,title:'Family and caregivers',text:'Explore consent-based sharing controls using imaginary sample records.',to:'/family',label:'Interactive preview'},
        {icon:CalendarDays,title:'Appointments and care',text:'Preview patient and clinician coordination, with no real booking or message sent.',to:'/clinicians',label:'Interactive preview'},
        {icon:HeartPulse,title:'Emergency resources',text:'Find official emergency assistance details. Swasthya does not dispatch services.',to:'/emergency',label:'Official information'}
      ].map(({icon:Icon,title,text,to,label})=><Link className="sp-card sp-feature" to={to} key={title}><div className="sp-card-top"><span className="sp-icon"><Icon size={25}/></span><span className="sp-label">{label}</span></div><h3>{title}</h3><p>{text}</p><span className="sp-link">Explore <ArrowRight size={16}/></span></Link>)}
    </div>
  </section>
  <section className="sp-bottom-banner"><div><span className="sp-eyebrow">DESIGNED FOR TRUST</span><h2>Useful tools, clear boundaries.</h2><p>This public preview does not collect patient accounts, store medical histories, prescribe treatment or book consultations. Your clinician remains responsible for medical advice.</p></div><ButtonLink secondary to="/privacy">Read our preview privacy details</ButtonLink></section>
</>;}

function Workspace(){const [reminder,setReminder]=useState(false);return <>
  <Heading eyebrow="YOUR WORKSPACE" title="A clearer health timeline" description="Explore a sample workspace to see how documents, visits and personal reminders could fit together."/>
  <DemoTag/>
  <div className="sp-grid three sp-metrics">
    <article className="sp-card"><FileText size={23}/><b>1</b><span>Sample document</span></article>
    <article className="sp-card"><CalendarDays size={23}/><b>1</b><span>Sample visit</span></article>
    <article className="sp-card"><Clock size={23}/><b>{reminder?'0':'1'}</b><span>Sample pending reminder</span></article>
  </div>
  <div className="sp-grid two"><article className="sp-card"><h2>Sample timeline</h2><TimelineRows/></article><article className="sp-card"><div className="sp-icon"><Clock size={24}/></div><h2>Reminder preview</h2><p>Example task: prepare your questions before a follow-up visit. No notifications are scheduled or sent.</p><button className="sp-button" onClick={()=>setReminder(!reminder)}>{reminder?'Reset sample reminder':'Mark sample reminder done'}<Check size={18}/></button><p role="status" className="sp-status">{reminder?'Sample reminder marked done.':'Sample reminder pending.'}</p></article></div>
  <Notice>All entries are fictional and reset when you leave this page. Personal record storage and reminders remain unavailable until identity, consent and backend access are verified.</Notice>
  <ButtonLink to="/reports" secondary>Try reading a document</ButtonLink>
</>;}
function Family(){const [shared,setShared]=useState(false);return <>
  <Heading eyebrow="CONSENT BY DESIGN" title="Care for family, on their terms." description="Preview how a family member could explicitly permit and revoke access to a particular record."/><DemoTag/>
  <div className="sp-grid two"><article className="sp-card"><div className="sp-icon"><UsersRound size={25}/></div><h2>Sample family member</h2><p>Fictional person · one example document · no actual caregiver is connected.</p><div className="sp-consent"><span><LockKeyhole size={20}/> Sample document access</span><b>{shared?'Allowed in preview':'Not shared'}</b></div><button className="sp-button" onClick={()=>setShared(!shared)}>{shared?'Revoke sample access':'Allow sample access'}<ArrowRight size={18}/></button></article><article className="sp-card"><span className="sp-eyebrow">CAREGIVER VIEW</span><h2>{shared?'Sample document visible':'Access is private'}</h2><p role="status">{shared?'The fictional document has been shared in this preview only.':'No documents are shared without permission.'}</p>{shared&&<div className="sp-row"><div className="sp-mini-icon"><FileText size={19}/></div><div><strong>Sample visit summary</strong><small>Fictional document metadata only</small></div></div>}</article></div>
  <Notice>Nothing leaves your browser. No real family record, name or permission is stored, created or shared.</Notice>
</>;}
function Clinicians(){const [reviewed,setReviewed]=useState(false);return <>
  <Heading eyebrow="CARE COORDINATION" title="A clinician's workflow, in preview." description="Explore document review and visit-request organization. These are example workflows, not real clinical actions."/><DemoTag/>
  <div className="sp-grid two"><article className="sp-card"><span className="sp-eyebrow">SAMPLE REVIEW QUEUE</span><h2>Document review request</h2><p>Fictional queue item · no personal or clinical information shown.</p><div className="sp-consent"><span><FileText size={20}/> Example report</span><b>{reviewed?'Reviewed in preview':'Awaiting review'}</b></div><button className="sp-button" onClick={()=>setReviewed(!reviewed)}>{reviewed?'Reset sample review':'Mark sample review complete'}<Check size={17}/></button><p className="sp-status" role="status">{reviewed?'Example status updated. No patient was notified.':'Preview status only.'}</p></article><article className="sp-card"><div className="sp-icon"><CalendarDays size={25}/></div><h2>Visit coordination</h2><p>Appointment requests, clinician messaging and confirmed prescriptions require verified patient and clinician identity. They are not available in this public release.</p><ButtonLink to="/doctors" secondary>Find a real provider</ButtonLink></article></div>
  <Notice>Sample review completion does not confirm a clinical finding, create a prescription or notify a patient.</Notice>
</>;}
function Directory(){return <><Heading eyebrow="OFFICIAL RESOURCES" title="Find a healthcare provider." description="Use these Indian government resources to discover providers, verify registration or locate hospitals. Swasthya is not affiliated with these services and does not maintain a live doctor roster."/>
  <div className="sp-grid three">{OFFICIAL.map(item=><ResourceCard item={item} key={item.name}/>)}</div><Notice>Confirm availability, registration, fees and any treatment directly with the provider. No appointment is made by opening these links.</Notice></>;}
function Emergency(){return <><Heading eyebrow="EMERGENCY INFORMATION" title="Need urgent assistance?" description="For an immediate emergency in India, contact the official emergency response service. Swasthya does not monitor emergencies, provide triage or dispatch ambulances."/><article className="sp-card sp-emergency"><AlertTriangle size={33}/><div><span className="sp-eyebrow">INDIA EMERGENCY RESPONSE</span><h2>112</h2><p>Integrated official emergency helpline.</p><div className="sp-cta"><a className="sp-button" href="tel:112">Call 112</a><a className="sp-link" href="https://www.india.gov.in/directory/helpline" target="_blank" rel="noopener noreferrer">Official helpline directory <ExternalLink size={16}/></a></div></div></article></>;}
function Privacy(){return <><Heading eyebrow="TRANSPARENT BY DESIGN" title="Your privacy in this preview." description="Explore Swasthya without registering, signing in or supplying medical information to a server."/><div className="sp-grid two"><article className="sp-card"><div className="sp-icon"><ShieldCheck size={25}/></div><h2>Local document reader</h2><p>OCR runs in browser memory using same-origin static application assets. Image contents and extracted text are not uploaded, transmitted, logged or saved by Swasthya. Clear the result or leave the page to discard it.</p></article><article className="sp-card"><div className="sp-icon"><LockKeyhole size={25}/></div><h2>Demo records only</h2><p>Workspace, family and clinician previews use fictional data and transient state. No real patient record, clinical chat, booking or medicine reminder is available. Any external official website has its own privacy terms.</p></article></div><Notice>Reading OCR text is not a medical diagnosis. Discuss original documents with a qualified clinician before acting on them.</Notice></>;}
function Unavailable(){return <><Heading eyebrow="COMING SOON" title="Verified clinical features are not available yet." description="Real medical histories, appointments, clinical chat, prescriptions and personal health recommendations require verified identity, consent and a reviewed healthcare backend."/><div className="sp-cta"><ButtonLink to="/health-profile">Explore a sample workspace</ButtonLink><ButtonLink to="/doctors" secondary>Find a healthcare provider</ButtonLink></div></>;}
function ReportReader(){
  const [file,setFile]=useState(null),[text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0);
  const worker=useRef(null),generation=useRef(0),input=useRef();
  useEffect(()=>()=>{generation.current+=1;worker.current?.terminate().catch(()=>{});},[]);
  const select=selected=>{if(!selected)return;setError('');setText('');setProgress(0);if(!['image/png','image/jpeg','image/webp','image/bmp'].includes(selected.type)||selected.size>5*1024*1024){setFile(null);setError('Choose a PNG, JPEG, WebP or BMP image up to 5 MB.');return;}setFile(selected);};
  const clear=()=>{generation.current+=1;worker.current?.terminate().catch(()=>{});worker.current=null;setBusy(false);setFile(null);setText('');setProgress(0);setError('');if(input.current)input.current.value='';};
  function selectSample(){
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=450;
    const ctx=canvas.getContext('2d');
    if(!ctx){setError('Could not create a sample image on this device.');return;}
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#000';ctx.font='bold 58px sans-serif';ctx.fillText('SYNTHETIC SAMPLE REPORT',50,100);
    ctx.font='42px sans-serif';ctx.fillText('Example document for testing only',50,205);ctx.fillText('No real patient data',50,310);
    canvas.toBlob(blob=>{if(blob){if(input.current) input.current.value='';select(new File([blob],'synthetic-sample.png',{type:'image/png'}));}},'image/png');
  }
  async function read(){
    if(!file||busy)return;
    const current=++generation.current;setBusy(true);setError('');setText('');setProgress(0);
    let active;let timer;let expired=false;
    try{
      const bitmap=await createImageBitmap(file);const area=bitmap.width*bitmap.height;bitmap.close();if(area>20000000)throw new Error('large');
      if(generation.current!==current)return;
      const base=new URL('/ocr/',window.location.origin).href;
      const task=createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base,workerBlobURL:false,cacheMethod:'none',logger:m=>{if(generation.current===current&&m.status==='recognizing text')setProgress(Math.round(m.progress*100));}});
      task.then(value=>{if(expired||generation.current!==current)value.terminate().catch(()=>{});}).catch(()=>{});
      active=await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('timeout'));},45000);})]);clearTimeout(timer);
      if(generation.current!==current){await active.terminate();return;}worker.current=active;
      const result=await Promise.race([active.recognize(file),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),60000);})]);clearTimeout(timer);
      if(generation.current!==current)return;
      const value=result?.data?.text?.trim()||'';if(value.length<5){setError('Could not read enough text. Choose a clearer image.');return;}setText(value);setProgress(100);
    }catch{if(generation.current===current)setError('Unable to read the image on this device. Use a clear image, no larger than 20 megapixels.');}
    finally{clearTimeout(timer);if(active)await active.terminate().catch(()=>{});if(generation.current===current){worker.current=null;setBusy(false);}}
  }
  return <><Heading eyebrow="AVAILABLE NOW · ON-DEVICE OCR" title="Turn a report image into readable text." description="Choose an image to extract its text locally. The image and text stay in browser memory; neither is uploaded or saved by Swasthya."/>
    <Notice>OCR can misread names, values, medicine names and instructions. Compare with the original document and consult a clinician before acting. No AI medical advice or interpretation is generated.</Notice>
    <div className="sp-grid two"><article className="sp-card"><h2>1. Select a document image</h2><div className="sp-upload" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)select(e.dataTransfer.files[0]);}}><UploadCloud size={38}/><strong>{file?file.name:'Drag and drop your image'}</strong><small>PNG, JPEG, WebP or BMP · up to 5 MB</small><input type="file" aria-label="Select report image" accept="image/png,image/jpeg,image/webp,image/bmp" ref={input} onChange={e=>select(e.target.files[0])} disabled={busy}/><button className="sp-sample-button" type="button" onClick={selectSample} disabled={busy}>Use a synthetic sample image</button></div><div className="sp-cta"><button className="sp-button" disabled={!file||busy} onClick={read}>{busy?<><Loader2 className="sp-spin" size={18}/> Reading…</>:<>Read image <ArrowRight size={18}/></>}</button><button className="sp-button sp-secondary" onClick={clear}>Clear</button></div>{busy&&<p role="status">Reading document… {progress}%</p>}{error&&<p className="sp-error" role="alert">{error}</p>}</article>
    <article className="sp-card"><h2>2. Review the extracted text</h2>{text?<pre className="sp-ocr-text">{text}</pre>:<div className="sp-empty"><FileText size={37}/><p>Extracted text will appear here.</p></div>}<p className="sp-muted">The result is unverified and will be discarded when you leave or clear this page.</p></article></div>
  </>;
}
function Missing(){return <Navigate to="/" replace/>;}
export default function PublicPreview(){const [menu,setMenu]=useState(false);const location=useLocation();const mainRef=useRef();useEffect(()=>{setMenu(false);window.scrollTo(0,0);},[location.pathname]);return <div className="sp-site">
  <a className="sp-skip" href="#main-content">Skip to content</a>
  <header className="sp-header"><div className="sp-header-inner"><Link to="/" className="sp-brand"><img src={logo} alt="" width="42" height="42"/><span>Swasthya<small>Health, made clear.</small></span></Link><button type="button" className="sp-menu" aria-expanded={menu} aria-label={menu?'Close navigation':'Open navigation'} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button><nav className={menu?'sp-nav open':'sp-nav'} aria-label="Main navigation">{NAV.map(([label,to])=><NavLink end={to==='/'} key={to} to={to}>{label}</NavLink>)}</nav><Link to="/emergency" className="sp-emergency-link"><Activity size={17}/> Emergency</Link></div></header>
  <div className="sp-preview-banner"><span className="sp-dot"/> Public product preview. No registration or real patient accounts required.</div>
  <main id="main-content" className="sp-main" ref={mainRef}><Routes>
    <Route path="/" element={<Home/>}/><Route path="/dashboard" element={<Home/>}/>
    <Route path="/health-profile" element={<Workspace/>}/><Route path="/workspace" element={<Workspace/>}/>
    <Route path="/reports" element={<ReportReader/>}/><Route path="/doctors" element={<Directory/>}/><Route path="/hospitals" element={<Directory/>}/>
    <Route path="/family" element={<Family/>}/><Route path="/clinicians" element={<Clinicians/>}/><Route path="/my-appointments" element={<Clinicians/>}/>
    <Route path="/privacy" element={<Privacy/>}/><Route path="/emergency" element={<Emergency/>}/>
    {['appointment','prescriptions','clinical-chat','profile','settings','symptoms','conditions','wellness','chat','scan-medicine','body-map','pharmacy','claims'].map(path=><Route key={path} path={'/'+path} element={<Unavailable/>}/>)}
    <Route path="*" element={<Missing/>}/>
  </Routes></main>
  <footer className="sp-footer"><div><Link to="/" className="sp-brand"><img src={logo} alt="" width="36" height="36"/><span>Swasthya<small>Health, made clear.</small></span></Link><p>Public product preview · made for India</p></div><div><Link to="/privacy">Privacy & availability</Link><Link to="/doctors">Official healthcare resources</Link><Link to="/emergency">Emergency information</Link></div><p>Not medical advice or a substitute for a qualified healthcare professional.</p></footer>
</div>;}
