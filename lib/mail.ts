import type {Pool,PoolClient} from 'pg';
import type {MailPayload} from './mail-delivery';
export async function queueMail(client:Pool|PoolClient,key:string,message:MailPayload){
  if(!message.to)return;
  await client.query('INSERT INTO mail_outbox(message_key,payload) VALUES($1,$2) ON CONFLICT(message_key) DO NOTHING',[key,JSON.stringify(message)]);
}
