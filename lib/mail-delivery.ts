export type MailPayload={to:string;subject:string;lines:string[]};
function escape(value:string){return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}
export async function deliverMail(message:MailPayload,key:string){
  if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM||!message.to)return false;
  try {
    const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:process.env.MAIL_FROM,to:[message.to],subject:message.subject,html:message.lines.map(l=>`<p>${escape(l)}</p>`).join('')}),signal:AbortSignal.timeout(10000)});
    return r.ok;
  }catch{return false;}
}
