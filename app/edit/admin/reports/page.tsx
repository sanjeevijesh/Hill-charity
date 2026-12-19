import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/auth';
import { getSite } from '@/lib/db';
import { DonationReports } from '@/components/donation-reports';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Donation reports',robots:{index:false,follow:false}};
export default async function ReportsPage(){
  if(!await isAdmin())redirect('/edit/admin');
  return <DonationReports theme={(await getSite(true)).site.settings.theme || 'blue'}/>;
}
