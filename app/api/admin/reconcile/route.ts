import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sameOrigin } from '@/lib/security';
import { limited } from '@/lib/db';
import { paymentsReady, reconcilePayments } from '@/lib/payments';
export async function POST(request:Request) {
  if(!sameOrigin(request))return NextResponse.json({error:'Request not allowed.'},{status:403});
  if(!await isAdmin())return NextResponse.json({error:'Please sign in.'},{status:401});
  if(!paymentsReady())return NextResponse.json({error:'Payments are not configured.'},{status:503});
  if(await limited('reconcile',1,60))return NextResponse.json({error:'Please wait a minute before checking again.'},{status:429});
  const result=await reconcilePayments();return NextResponse.json(result);
}
