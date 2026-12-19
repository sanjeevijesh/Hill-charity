'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, LoaderCircle } from 'lucide-react';

export function EnquiryForm({ kind = 'contact' }: { kind?: 'contact' | 'volunteer' | 'corporate' }) {
  const [busy, setBusy] = useState(false); const lock = useRef(false);
  const requestKey=useRef('');
  const [message, setMessage] = useState(''); const [success, setSuccess] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (process.env.NEXT_PUBLIC_HTML_PREVIEW === '1') { setMessage('This offline copy cannot submit details. Please contact Hill Charity directly.'); return; }
     if (lock.current) return; lock.current = true; setBusy(true); setMessage('');
    const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
    try {
      requestKey.current ||= crypto.randomUUID();
      const r = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, requestKey:requestKey.current, kind, consent: data.consent === 'on' }) });
      const result = await r.json(); if (!r.ok) {if(r.status===409)requestKey.current='';throw new Error(result.error || 'Unable to send. Please try again.');}
      if(!result.reference) throw new Error('Reference unavailable. Please contact Hill Charity before resubmitting.');
      setSuccess(true); setMessage(`Thank you. Your ${kind === 'volunteer' ? 'application' : 'message'} has been received. Reference: ${result.reference}.`); form.reset();requestKey.current='';
    } catch (e) { setMessage(e instanceof Error && !(e instanceof SyntaxError) && !(e instanceof TypeError) ? e.message : 'Unable to send. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  if (success) return <div className="form-success" role="status"><CheckCircle2 size={36}/><h3>Thank you for reaching out.</h3><p>{message}</p><button className="button secondary" onClick={() => { setSuccess(false); setMessage(''); }}>Send another message</button></div>;
  return <form method="post" className="public-form" onSubmit={submit}>
    <div className="form-grid"><label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label><label>Email address<input name="email" type="email" required maxLength={200} autoComplete="email"/></label></div>
    <label>Phone number <span className="optional">(optional)</span><input name="phone" type="tel" maxLength={30} autoComplete="tel"/></label>
    {kind === 'corporate' && <label>Organisation<input name="organisation" required maxLength={150} autoComplete="organization"/></label>}
    {kind === 'volunteer' && <div className="form-grid"><label>City<input name="city" required maxLength={100} autoComplete="address-level2"/></label><label>Available from<input name="availability" type="date"/></label></div>}
    {kind === 'contact' && <label>Enquiry topic<select name="interest"><option>General enquiry</option><option>Individual support</option><option>Donation receipt</option><option>Annual reports</option><option>Programme information</option><option>Press enquiry</option></select></label>}
    {kind !== 'contact' && <label>Area of interest<select name="interest" required defaultValue=""><option value="" disabled>Select an area</option><option>Education & mentoring</option><option>Elder care</option><option>Food & community support</option><option>Events & fundraising</option><option>Corporate partnership</option><option>Other</option></select></label>}
    <label>{kind === 'volunteer' ? 'Tell us a little about yourself' : 'Your message'}<textarea name="message" required minLength={10} maxLength={5000} rows={5}/></label>
    <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <label className="checkbox"><input name="consent" type="checkbox" required/><span>I agree to the <Link href="/privacy">privacy policy</Link>.</span></label>
    {message && <p role="alert" className="form-error">{message}</p>}
    <button className="button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : <ArrowUpRight size={18}/>} {busy ? 'Sending…' : kind === 'volunteer' ? 'Send application' : 'Send message'}</button>
  </form>;
}

export { DonationForm } from './manual-giving';
