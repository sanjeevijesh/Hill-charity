'use client';
import Link from 'next/link';
import {useState} from 'react';

export function TransferReview() {
  const [claim,setClaim] = useState<{id:string;name:string;amount:number;method:string}|null>(null);
  const [reference,setReference] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      const payload = claim ? {action:'confirm', reference, id:claim.id, method:fields.get('method'),
        amount:Math.round(Number(fields.get('amount'))*100), matched:fields.has('matched')} : {action:'lookup',reference};
      const response = await fetch('/api/admin/transfers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const body = await response.json();
      if (!response.ok) {setMessage(body.error);return;}
      if (claim) {setClaim(null);setReference('');setMessage('Transfer confirmed and included in donation reports.');}
      else setClaim(body.claim);
    } catch {setMessage('Verification unavailable. Check the report before retrying.');}
    finally {setBusy(false);}
  }
  return <main className="container" style={{maxWidth:620,paddingBlock:40}}>
    <Link href="/edit/admin/reports">Back to donation reports</Link><h1>Verify a transfer</h1>
    <form className="public-form" onSubmit={submit}>
      <label>Reference from the receiving bank statement<input required value={reference} readOnly={!!claim} disabled={busy}
        onChange={e=>setReference(e.target.value.toUpperCase())} pattern="[A-Z0-9]{6,35}" maxLength={35}/></label>
      {claim && <>
        <p>Claim from <strong>{claim.name}</strong> for ₹{(claim.amount/100).toLocaleString('en-IN')}.</p>
        <label>Amount credited (₹)<input name="amount" type="number" step=".01" min=".01" required/></label>
        <label>Transfer method<select name="method" required defaultValue=""><option value="">Select method</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option></select></label>
        <label className="checkbox"><input type="checkbox" name="matched" required/>I matched the sender, beneficiary, amount and reference to the settled bank credit.</label>
      </>}
      <button className="admin-button primary" disabled={busy}>{claim?'Confirm settled transfer':'Find transfer'}</button>
      {claim && <button type="button" className="admin-button" disabled={busy} onClick={()=>{setClaim(null);setMessage('');}}>Cancel</button>}
      {message && <p role="status">{message}</p>}
    </form>
  </main>;
}
