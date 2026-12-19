import {databaseConnection} from '../lib/database-config.ts';
import nextEnv from '@next/env';
import pg from 'pg';
import {deliverMail} from '../lib/mail-delivery.ts';
nextEnv.loadEnvConfig(process.cwd());
if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM){console.log('Email delivery is not configured. Queued messages remain pending.');process.exit(0);}
const p=new pg.Pool({...databaseConnection(process.env.DATABASE_URL,process.env.DATABASE_SSL_CA),max:2,connectionTimeoutMillis:5000});
let sent=0,failed=0;
try {
  for(let i=0;i<25;i++){
    const r=await p.query(`UPDATE mail_outbox SET locked_until=now()+interval '2 minutes',attempts=attempts+1 WHERE id=(SELECT id FROM mail_outbox WHERE sent_at IS NULL AND cancelled_at IS NULL AND next_attempt_at<=now() AND (locked_until IS NULL OR locked_until<now()) ORDER BY next_attempt_at,id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`);
    if(!r.rowCount)break;const job=r.rows[0];
    if(await deliverMail(job.payload,job.message_key)){
      const c=await p.connect();try{await c.query('BEGIN');await c.query('UPDATE mail_outbox SET sent_at=now(),locked_until=NULL,last_error=NULL WHERE id=$1',[job.id]);if(job.message_key.startsWith('donation:'))await c.query('UPDATE donations SET acknowledged_at=now() WHERE id=$1',[job.message_key.slice(9)]);await c.query('COMMIT');sent++;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
    }else{await p.query("UPDATE mail_outbox SET locked_until=NULL,next_attempt_at=now()+($2*interval '1 second'),last_error='Delivery failed; retry scheduled' WHERE id=$1",[job.id,Math.min(86400,60*2**Math.min(job.attempts,10))]);failed++;}
  }
}finally{await p.end();}
console.log(`Email worker: ${sent} sent, ${failed} scheduled for retry.`);
