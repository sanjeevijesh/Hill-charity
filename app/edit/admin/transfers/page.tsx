import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/auth';
import { TransferReview } from '@/components/transfer-review';
export default async function Page() {
  if (!await isAdmin()) redirect('/edit/admin');
  return <TransferReview/>;
}
