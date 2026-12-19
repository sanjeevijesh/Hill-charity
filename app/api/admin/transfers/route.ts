import { z } from 'zod';
import { NextResponse } from 'next/server';
import { adminIdentity } from '@/lib/auth';
import { db, limited } from '@/lib/db';
import { sameOrigin } from '@/lib/security';
import { readJson, RequestError } from '@/lib/request';
import { confirmTransfer, transferClaim } from '@/lib/manual-verification';

const reference = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6,35}$/);
const schema = z.discriminatedUnion('action', [
  z.object({action:z.literal('lookup'), reference}),
  z.object({action:z.literal('confirm'), reference, id:z.uuid(), amount:z.number().int().positive().max(100000000),
    method:z.enum(['upi','bank_transfer']), matched:z.literal(true)})
]);
const reply = (body: unknown, status=200) => NextResponse.json(body, {status,headers:{'Cache-Control':'private, no-store'}});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({error:'Request not allowed.'},403);
  try {
    const actor = await adminIdentity();
    if (!actor) return reply({error:'Please sign in.'},401);
    if (await limited('transfer-review:'+actor,120,3600)) return reply({error:'Please try again later.'},429);
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) return reply({error:'Check the transfer details.'},400);
    const input = parsed.data;
    const pool = await db();
    if (input.action === 'lookup') {
      const rows = await transferClaim(pool,input.reference);
      if (!rows.length) return reply({error:'No submitted transfer matches this reference.'},404);
      if (rows.length > 1) return reply({error:'Multiple claims use this reference. Investigate before confirming.'},409);
      if (rows[0].status !== 'created') return reply({error:'This transfer has already been processed.'},409);
      return reply({claim:rows[0]});
    }
    return await confirmTransfer(pool,input,actor) ? reply({confirmed:true}) :
      reply({error:'The amount, method or reference could not be matched to a single pending claim.'},409);
  } catch (error) {
    if (error instanceof RequestError) return reply({error:error.message},error.status);
    if ((error as {code?:string})?.code === '23505') return reply({error:'This credit was already used.'},409);
    return reply({error:'Could not complete verification. Check the report before retrying.'},503);
  }
}
