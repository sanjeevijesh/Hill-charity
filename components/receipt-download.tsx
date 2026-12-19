'use client';
import { useRef, useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';

export type PaymentProof = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
export function ReceiptDownload({ proof, donationId, className = 'button secondary' }: { proof?: PaymentProof; donationId?: string; className?: string }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const lock = useRef(false);
  async function download() {
    if (lock.current) return; lock.current = true; setBusy(true); setError('');
    try {
      const response = await fetch('/api/donations/receipt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(proof || { donationId }) });
      if (!response.ok) { const result = await response.json(); throw new Error(result.error); }
      const blob = await response.blob(); if (!blob.size || !response.headers.get('Content-Type')?.includes('application/pdf')) throw new Error('Unable to download receipt.');
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url;
      link.download = `Hill-Charity-${donationId || proof?.razorpay_payment_id || 'donation'}.pdf`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to download receipt.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="receipt-download"><button type="button" className={className} disabled={busy} onClick={download}>{busy ? <LoaderCircle className="spin" size={16}/> : <Download size={16}/>} {busy ? 'Preparing receipt…' : 'Download receipt'}</button>{error && <p className="form-error" role="alert">{error}</p>}</div>;
}
