import { NextResponse } from 'next/server';
import { inquirySchema, matchingInquiry, inquiryMailLines } from '@/lib/inquiry-model';
import { randomUUID } from 'node:crypto';
import { db, limited } from '@/lib/db';
import { clientIdentity } from '@/lib/client-identity';
import { hashToken,sameOrigin } from '@/lib/security';
import { queueMail } from '@/lib/mail';
import { readJson, RequestError } from '@/lib/request';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Request not allowed.' }, { status: 403 });
  if (Number(request.headers.get('content-length')) > 24000) return NextResponse.json({ error: 'Message is too long.' }, { status: 413 });
  try {
    const parsed = inquirySchema.safeParse(await readJson(request,24000));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Check your details.' }, { status: 400 });
    if (parsed.data.website) return NextResponse.json({ ok: true, reference: randomUUID().slice(0, 8) });
    const data = parsed.data;
    const source=clientIdentity(request);
    if(await limited(`inquiry-requests:${source}`,120,60))return NextResponse.json({error:'Too many messages. Please try again later.'},{status:429});
    const prior=await(await db()).query('SELECT id,payload FROM inquiries WHERE request_key=$1',[data.requestKey]);
    if(prior.rowCount)return matchingInquiry(prior.rows[0].payload,data)?NextResponse.json({ok:true,reference:prior.rows[0].id.slice(0,8)}):NextResponse.json({error:'Please start a new enquiry.'},{status:409});
    if(await limited(`inquiry-source:${source}`,10,3600)||await limited(`inquiry:${source}:${hashToken(data.email.toLowerCase())}`,4,3600))return NextResponse.json({error:'Too many messages. Please try again later.'},{status:429});
    const id = randomUUID();
    const client=await(await db()).connect();
    try {
      await client.query('BEGIN');
      const inserted=await client.query('INSERT INTO inquiries(id,request_key,kind,payload) VALUES($1,$2,$3,$4) ON CONFLICT(request_key) DO NOTHING RETURNING id',[id,data.requestKey,data.kind,JSON.stringify(data)]);
      let reference=id;
      if(inserted.rowCount)await queueMail(client,`inquiry:${id}`,{to:process.env.ENQUIRY_TO||'',subject:`New ${data.kind} enquiry`,lines:inquiryMailLines(data,id)});
      else {
        const previous=await client.query('SELECT id,payload FROM inquiries WHERE request_key=$1',[data.requestKey]);
        if(!matchingInquiry(previous.rows[0].payload,data)){await client.query('ROLLBACK');return NextResponse.json({error:'Please start a new enquiry.'},{status:409});}
        reference=previous.rows[0].id;
      }
      await client.query('COMMIT');return NextResponse.json({ok:true,reference:reference.slice(0,8)});
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  } catch(e) { return NextResponse.json({ error: e instanceof RequestError?e.message:'Unable to send your message. Please try again or call us.' }, { status: e instanceof RequestError?e.status:503 }); }
}
