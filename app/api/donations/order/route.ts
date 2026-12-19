import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db, limited, getSite } from '@/lib/db';
import { clientIdentity } from '@/lib/client-identity';
import { sameOrigin } from '@/lib/security';
import { readJson, RequestError } from '@/lib/request';

const details = z.object({
  requestKey: z.uuid(),
  name: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  phone: z.string().trim().max(25).regex(/^\+?[\d ()-]+$/).refine(v => /^\d{7,15}$/.test(v.replace(/\D/g, ''))),
  amount: z.number().int().min(100).max(100000000).multipleOf(100),
  packageId: z.string().max(80),
  meals: z.array(z.enum(['Breakfast', 'Lunch', 'Dinner'])).max(3),
  note: z.string().trim().max(120),
  consent: z.literal(true)
});
const transfer = z.object({
  requestKey: z.uuid(), id: z.uuid(),
  method: z.enum(['upi', 'bank_transfer']),
  reference: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6,35}$/)
});

function failure(error: unknown) {
  return error instanceof RequestError
    ? NextResponse.json({ error: error.message }, { status: error.status })
    : NextResponse.json({ error: 'Could not save your details. Please try again.' }, { status: 503 });
}

async function guard(request: Request) {
  if (!sameOrigin(request)) throw new RequestError('Request not allowed.', 403);
  if (await limited('manual-donation:' + clientIdentity(request), 60, 3600))
    throw new RequestError('Please try again later.', 429);
}

export async function POST(request: Request) {
  try {
    await guard(request);
    const parsed = details.safeParse(await readJson(request));
    if (!parsed.success) throw new RequestError('Check your contact details and donation amount.');
    const { requestKey, name, email, phone, amount, packageId, meals, note } = parsed.data;
    const pack = packageId && (await getSite()).site.settings.packages?.find(p => p.active && p.id === packageId);
    if (packageId && !pack) throw new RequestError('Please choose an available cause.', 409);
    if (meals.length && (packageId !== 'one-day-lunch' || new Set(meals).size !== meals.length ||
      meals.reduce((sum, meal) => sum + (meal === 'Breakfast' ? 50000 : 100000), 0) !== amount))
      throw new RequestError('Check the meal selection and amount.');
    const programme = meals.length ? 'Meals: ' + meals.join(', ') : pack ? pack.name : 'General support';
    const donor = { name, email, phone, programme, note, consent: true, paymentMode: 'live', manual: true,
      package: pack && pack.amount === amount && !meals.length
        ? { id: pack.id, name: pack.name, type: pack.type, amount } : null };
    // Reuse a draft on edits and network retries. A submitted reference seals the record.
    const result = await (await db()).query(`
      INSERT INTO donations(id,request_key,amount,donor) VALUES($1,$2,$3,$4)
      ON CONFLICT(request_key) DO UPDATE SET amount=excluded.amount, donor=excluded.donor
      WHERE donations.status='created' AND donations.donor->>'manual'='true'
        AND NOT (donations.donor ? 'transferReference')
      RETURNING id`, [randomUUID(), requestKey, amount, JSON.stringify(donor)]);
    if (!result.rowCount) throw new RequestError('Already submitted. Contact Hill Charity before paying again.', 409);
    return NextResponse.json({ id: result.rows[0].id });
  } catch (error) { return failure(error); }
}

export async function PATCH(request: Request) {
  try {
    await guard(request);
    const parsed = transfer.safeParse(await readJson(request));
    if (!parsed.success) throw new RequestError('Enter a valid transaction ID or UTR.');
    const { id, requestKey, method, reference } = parsed.data;
    // A donor-supplied reference is never proof of payment or a provider payment ID.
    const result = await (await db()).query(`
      UPDATE donations SET donor=donor || $3::jsonb
      WHERE id=$1 AND request_key=$2 AND status='created' AND donor->>'manual'='true'
        AND (NOT (donor ? 'transferReference') OR donor @> $3::jsonb)`,
      [id, requestKey, JSON.stringify({ paymentMethod: method, transferReference: reference })]);
    if (!result.rowCount) throw new RequestError('Could not match this transfer. Contact Hill Charity before paying again.', 409);
    return NextResponse.json({ submitted: true });
  } catch (error) { return failure(error); }
}
