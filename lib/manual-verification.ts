import type { Pool } from 'pg';

// Look up the bank reference across all claims, including earlier confirmations.
export async function transferClaim(pool: Pool, reference: string) {
  const result = await pool.query(
    `SELECT id, amount, status, donor->>'name' AS name, donor->>'paymentMethod' AS method
     FROM donations WHERE currency='INR' AND donor->>'manual'='true'
       AND donor->>'transferReference'=$1 LIMIT 2`, [reference]);
  return result.rows;
}

export async function confirmTransfer(pool: Pool, input: {
  id: string; reference: string; amount: number; method: string
}, actor: string) {
  // payment_id is unique in PostgreSQL. Concurrent confirmations cannot reuse a credit.
  const result = await pool.query(
    `UPDATE donations AS d SET status='paid', reconciled_at=now(),
       payment_id='manual:' || $2, donor=donor || jsonb_build_object('verifiedBy',$5::text)
     WHERE d.id=$1 AND d.status='created' AND d.order_id IS NULL AND d.payment_id IS NULL
       AND d.currency='INR' AND d.amount=$3 AND d.donor->>'manual'='true'
       AND d.donor->>'transferReference'=$2 AND d.donor->>'paymentMethod'=$4
       AND NOT EXISTS (SELECT 1 FROM donations other WHERE other.id<>d.id
         AND other.donor->>'manual'='true' AND other.donor->>'transferReference'=$2)
     RETURNING id`, [input.id,input.reference,input.amount,input.method,actor]);
  return result.rowCount === 1;
}
