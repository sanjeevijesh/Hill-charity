import type { Metadata } from 'next';
import { resolveAdminAccounts } from '@/lib/admin-accounts';
import { isAdmin } from '@/lib/auth';
import { db, getSite } from '@/lib/db';
import { AdminLogin } from '@/components/admin-login';
import { redirect } from 'next/navigation';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Donation reports',robots:{index:false,follow:false}};
export default async function AdminPage(){if(!await isAdmin()){const accounts=await resolveAdminAccounts(await db());return <AdminLogin mfa={accounts.some(a=>!!a.totpSecret)} theme={(await getSite()).site.settings.theme || 'blue'}/>;}redirect('/edit/admin/reports');}
