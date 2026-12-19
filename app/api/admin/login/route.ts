import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cookies } from 'next/headers';
import { db,limited } from '@/lib/db';
import { COOKIE, sessionCookieOptions } from '@/lib/auth';
import { accountEpoch, isAdminAuthReady, resolveAdminAccounts } from '@/lib/admin-accounts';
import { clientIdentity } from '@/lib/client-identity';
import { verifyTotp } from '@/lib/totp';
import { hashToken,newToken,sameOrigin,verifyPasswordAsync } from '@/lib/security';
import { readJson,RequestError } from '@/lib/request';

export async function POST(request:Request) {
  if(!sameOrigin(request))return NextResponse.json({error:'Request not allowed.'},{status:403});
  try {
    const p = await db();
    const accounts = await resolveAdminAccounts(p);
    if (!isAdminAuthReady(accounts)) return NextResponse.json({error:'Administrator sign-in requires secure configuration. Contact the site administrator.'},{status:503});
    const input=z.object({username:z.string().trim().min(1).max(100),password:z.string().max(256),code:z.string().max(6).default('')}).safeParse(await readJson(request));
    if(!input.success)return NextResponse.json({error:'Enter valid sign-in details.'},{status:400});
    const source=clientIdentity(request),identity=hashToken(input.data.username);
    // Dual-tier rate limiting:
    // Tier 1 (IP source): 60 attempts in 900s protects shared NAT/corporate egress IPs.
    // Tier 2 (Account per source): 12 attempts in 900s isolates account-targeted attacks without cross-client lockout.
    if(await limited(`admin-login:source:${source}`,60,900)||await limited(`admin-login:account:${source}:${identity}`,12,900))return NextResponse.json({error:'Too many attempts from this connection. Please try again in 15 minutes.'},{status:429});
    const account=accounts.find(a=>a.username===input.data.username);
    // Unknown users still perform a bounded asynchronous password hash.
    const verified=await verifyPasswordAsync(input.data.password,(account||accounts[0]).passwordHash);
    const step=account?.totpSecret?verifyTotp(account.totpSecret,input.data.code):null;
    if(!account||!verified||(account.totpSecret&&step===null))return NextResponse.json({error:'Incorrect sign-in details or authentication code.'},{status:401});
    const token=newToken(),client=await p.connect();
    try {
      await client.query('BEGIN');
      if(account.totpSecret){
        await client.query("DELETE FROM admin_totp_used WHERE used_at<now()-interval '5 minutes'");
        const used=await client.query('INSERT INTO admin_totp_used(identity_hash,step) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING step',[accountEpoch(account),step]);
        if(!used.rowCount){await client.query('ROLLBACK');return NextResponse.json({error:'Incorrect sign-in details or authentication code.'},{status:401});}
      }
      await client.query('DELETE FROM admin_sessions WHERE expires_at<now()');
      await client.query("INSERT INTO admin_sessions(token_hash,auth_epoch,expires_at) VALUES($1,$2,now()+interval '6 hours')",[hashToken(token),accountEpoch(account)]);
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    (await cookies()).set(COOKIE,token,sessionCookieOptions());
    return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
  }catch(error){return NextResponse.json({error:error instanceof RequestError?error.message:'Login is unavailable. Please try again.'},{status:error instanceof RequestError?error.status:503});}
}
