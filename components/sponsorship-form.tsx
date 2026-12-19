'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowRight, Check, LoaderCircle } from 'lucide-react';

export function SponsorshipForm() {
  const [choice, setChoice] = useState('1');
  const [count, setCount] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const lock = useRef(false);
  const requestKey = useRef('');
  const children = Number(choice === 'other' ? count : choice);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (process.env.NEXT_PUBLIC_HTML_PREVIEW === '1') { setError('This offline copy cannot submit details. Please contact Hill Charity directly.'); return; }
    
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      requestKey.current ||= crypto.randomUUID();
      const response = await fetch('/api/inquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, requestKey: requestKey.current, kind: 'sponsorship', children, consent: data.consent === 'on' })
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) requestKey.current = '';
        throw new Error(result.error || 'Unable to send your request. Please try again.');
      }
      if(!result.reference) throw new Error('Reference unavailable. Please contact Hill Charity before resubmitting.');
      setReference(result.reference); requestKey.current = '';
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to send your request.'); }
    finally { lock.current = false; setBusy(false); }
  }
  if (reference) return <div className="sponsorship-success" role="status"><Check size={28}/><h3>Thank you for offering your support.</h3><p>Our team will contact you about sponsoring {children === 1 ? 'one child' : `${children} children`}.</p><small>Reference: {reference}</small></div>;
  return <form method="post" className="public-form sponsorship-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>I would like to support</legend>
      <div className="sponsorship-options">{[{ value: '1', title: 'One child' }, { value: '2', title: 'Two children' }, { value: 'other', title: 'More children' }].map(option =>
        <label key={option.value} className={`sponsorship-option ${choice === option.value ? 'selected' : ''}`}>
          <input type="radio" name="sponsorship-choice" value={option.value} checked={choice === option.value} onChange={() => setChoice(option.value)}/>
          <span><strong>{option.title}</strong></span>
        </label>)}
      </div>
      {choice === 'other' && <label className="sponsorship-count">Number of children<input type="number" min="1" max="50" step="1" required value={count} onChange={e => setCount(e.target.value)} onWheel={e => e.currentTarget.blur()}/></label>}
      <p className="sponsorship-note">Monthly sponsorship. Our team will confirm the contribution and arrangements with you.</p>
      <div className="form-grid"><label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label><label>Email address<input name="email" type="email" required maxLength={200} autoComplete="email"/></label></div>
      <label>Phone number <span className="optional">(optional)</span><input name="phone" type="tel" maxLength={30} autoComplete="tel"/></label>
      <label>Message <span className="optional">(optional)</span><textarea name="message" rows={3} maxLength={5000}/></label>
      <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
      <label className="checkbox"><input name="consent" type="checkbox" required/><span>I agree to the <Link href="/privacy">privacy policy</Link>.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button sponsorship-submit" disabled={busy}>{busy ? <LoaderCircle size={18} className="spin"/> : <ArrowRight size={18}/>} {busy ? 'Sending…' : 'Enquire about sponsorship'}</button>
    </fieldset>
  </form>;
}
