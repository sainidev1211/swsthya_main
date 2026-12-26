import {randomUUID} from 'node:crypto';
export async function enqueue(tx,{key,recipient,kind,resource,status='',runAt=new Date().toISOString()}){
 if(!recipient)return;
 await tx.query(`INSERT INTO workflow_jobs(id,job_key,recipient_id,kind,resource_id,expected_status,run_at)
   VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(job_key) DO NOTHING`,[randomUUID(),key,recipient,kind,resource,status,runAt]);
}
export async function requestJobs(tx,r,status,version,actorId){
 const p=(await tx.query("SELECT owner_id,status FROM partners WHERE id=$1",[r.partner_id])).rows[0];
 const d=r.delivery_partner_id?(await tx.query("SELECT owner_id,status FROM partners WHERE id=$1",[r.delivery_partner_id])).rows[0]:null;
 const recipients=new Set([r.patient_id]);
 if(p?.status==='verified')recipients.add(p.owner_id);
 if(d?.status==='verified'&&['ready','picked_up','delivered'].includes(status))recipients.add(d.owner_id);
 for(const recipient of recipients){if(recipient!==actorId)await enqueue(tx,{key:'request:'+r.id+':'+version+':'+recipient,recipient,kind:'request_status',resource:r.id,status})}
}
async function eligible(tx,j){
 if(j.kind==='reminder_due'){const q=(await tx.query('SELECT owner_id,done FROM reminders WHERE id=$1',[j.resource_id])).rows[0];return q?.owner_id===j.recipient_id&&!q.done;}
 if(j.kind==='family_access'){const q=(await tx.query('SELECT owner_id,recipient_id,status FROM record_shares WHERE id=$1',[j.resource_id])).rows[0];return Boolean(q&&(q.owner_id===j.recipient_id||q.recipient_id===j.recipient_id)&&q.status===j.expected_status);}
 if(j.kind==='provider_review'){const q=(await tx.query('SELECT owner_id,status FROM partners WHERE id=$1',[j.resource_id])).rows[0];return q?.owner_id===j.recipient_id&&q.status===j.expected_status;}
 const q=(await tx.query(`SELECT r.*,p.owner_id AS provider_owner,p.status AS provider_status,d.owner_id AS driver_owner,d.status AS driver_status FROM service_requests r JOIN partners p ON p.id=r.partner_id LEFT JOIN partners d ON d.id=r.delivery_partner_id WHERE r.id=$1`,[j.resource_id])).rows[0];
 if(!q)return false;
 const access=q.patient_id===j.recipient_id||(q.provider_owner===j.recipient_id&&q.provider_status==='verified')||(q.driver_owner===j.recipient_id&&q.driver_status==='verified'&&['ready','picked_up','delivered'].includes(q.status));
 if(!access)return false;
 if(j.kind==='consultation_due')return q.kind==='consultation'&&q.status==='confirmed';
 if(j.kind==='consultation_message')return q.kind==='consultation'&&['confirmed','completed'].includes(q.status);
 return ['request_status'].includes(j.kind); // the status event is durable history, not an invented current state.
}
const generic={request_status:'A healthcare request status was updated. Open Requests for the latest status.',reminder_due:'A personal reminder you created is due.',consultation_due:'A confirmed consultation you requested is approaching. Check the actual booking details.',consultation_message:'You have a new consultation message. Sign in to view it.',family_access:'Your family record access changed. Review your Family dashboard.',provider_review:'Your provider verification status changed. Open the partner page.'};
export async function runDueJobs(db,{recipient=null,limit=100}={}){
 const max=Math.min(Math.max(limit,1),100);
 return db.transaction(async tx=>{
  // One DB transaction does the whole local effect. SKIP LOCKED prevents concurrent
  // workers from claiming the same job; INSERT unique key provides idempotency.
  const {rows}=await tx.query(`SELECT * FROM workflow_jobs WHERE state='pending' AND run_at<=now()
    AND ($1::uuid IS NULL OR recipient_id=$1) ORDER BY run_at,created_at LIMIT $2 FOR UPDATE SKIP LOCKED`,[recipient,max]);
  let completed=0,skipped=0;
  for(const j of rows){
   if(await eligible(tx,j)){
    await tx.query('INSERT INTO notifications(id,job_key,account_id,kind,resource_id,message) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(job_key) DO NOTHING',[randomUUID(),j.job_key,j.recipient_id,j.kind,j.resource_id,generic[j.kind]]);
    await tx.query("UPDATE workflow_jobs SET state='completed',completed_at=now() WHERE id=$1",[j.id]);completed++;
   }else{await tx.query("UPDATE workflow_jobs SET state='skipped',completed_at=now() WHERE id=$1",[j.id]);skipped++;}
  }
  return {completed,skipped};
 });
}
