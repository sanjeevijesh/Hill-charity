'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Landmark, QrCode } from 'lucide-react';
import type { Site } from '@/lib/model';
import { PACKAGE_CUSTOM_CONFIG } from '@/lib/donation-package';
import { TransferDetails } from './giving-contact';
import {url} from './journal';

const prices = { Breakfast: 500, Lunch: 1000, Dinner: 1000 };
type Meal = keyof typeof prices;
const money = (value: number) => '₹' + value.toLocaleString('en-IN');

export function DonationForm({ packages = [], compact, onPackageChange }: {
  packages?: Site['settings']['packages'];
  compact?: boolean;
  onPackageChange?: (id: string) => void;
}) {
  const [cause, setCause] = useState('');
  const [amount, setAmount] = useState('1000');
  const [meals, setMeals] = useState<Meal[]>([]);
  const [step, setStep] = useState<'details' | 'transfer' | 'sent'>('details');
  const [method, setMethod] = useState<'upi' | 'bank_transfer'>('upi');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef('');
  const id = useRef('');
  const title = useRef<HTMLHeadingElement>(null);
  const active = packages.filter(p => p.active);
  const config = PACKAGE_CUSTOM_CONFIG[cause];
  const total = money(Number(amount));

  useEffect(() => {
    if (compact) return;
    const query = new URLSearchParams(location.search);
    const related:Record<string,string>={aged:'welfare',abandoned:'full-child-care',feed:'one-day-lunch',child:'education',women:'welfare',awareness:'welfare',disaster:'welfare'};
    const pack = packages.find(p => p.active && p.id === (query.get('package') || related[query.get('programme')||'']));
    const preset = Number(query.get('amount'));
    if (pack) {
      setCause(pack.id);
      onPackageChange?.(pack.id);
    }
    if (Number.isInteger(preset) && preset >= 1 && preset <= 1000000) setAmount(String(preset));
    else if (pack) setAmount(String(pack.amount / 100));
    if (pack?.id === 'one-day-lunch') {
      const selected=[...new Set((query.get('meals')?.split(',') || []).filter((m): m is Meal => Object.hasOwn(prices, m)))];
      if (selected.reduce((sum,m)=>sum+prices[m],0)===preset) setMeals(selected);
    }
  }, [compact, packages, onPackageChange]);

  function changeStep(next: typeof step) {
    setError('');
    setStep(next);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'nearest' });
    });
  }

  function chooseMeals(next: Meal[]) {
    setMeals(next);
    setAmount(String(next.reduce((sum, meal) => sum + prices[meal], 0) || 1000));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!compact && process.env.NEXT_PUBLIC_HTML_PREVIEW === '1') { setError('This offline copy cannot submit details. Please contact Hill Charity directly.'); return; }
    
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (compact) {
      const query = new URLSearchParams({ amount, package: cause, meals: meals.join(',') });
      location.assign(url('/donate?' + query));
      return;
    }
    setBusy(true);
    setError('');
    try {
      key.current ||= crypto.randomUUID();
      const details = step === 'details';
      const body = details
        ? { ...values, consent: values.consent === 'on', note: values.note || '', amount: Number(amount) * 100, packageId: cause, meals }
        : { id: id.current, method, reference: values.reference };
      const response = await fetch('/api/donations/order', {
        method: details ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, requestKey: key.current })
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error || (details ? 'Please check your details.' : 'Contact Hill Charity before paying again.')); return; }
      if (details ? !result.id : result.submitted !== true) throw new Error('Incomplete response');
      if (details) id.current = result.id;
      changeStep(details ? 'transfer' : 'sent');
    } catch {
      setError(step === 'details' ? 'Unable to save. Please try again.' : 'Retry sending the reference. Do not pay again.');
    } finally { setBusy(false); }
  }

  return <div className="gift-box">
    {!compact && step !== 'sent' && <div className="gift-progress">
      <span aria-current={step === 'details' ? 'step' : undefined}>1. Your details</span>
      <span aria-current={step === 'transfer' ? 'step' : undefined}>2. Payment</span>
    </div>}
    <h2 ref={title} tabIndex={-1}>{step === 'details' ? 'Make a donation' : step === 'transfer' ? 'Transfer ' + total : 'Reference received'}</h2>
    <form method="post" hidden={step !== 'details'} onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Donation cause
          <select value={cause} onChange={event => {
            const value = event.target.value;
            setCause(value);
            onPackageChange?.(value);
            setMeals([]);
            setAmount(String((active.find(p => p.id === value)?.amount || 100000) / 100));
          }}>
            <option value="">General support</option>
            {active.map(pack => <option key={pack.id} value={pack.id}>{pack.id === 'one-day-lunch' ? 'Sponsor meals for a day' : pack.name}</option>)}
          </select>
        </label>
        {cause === 'one-day-lunch' && <div className="gift-options">
          {(Object.keys(prices) as Meal[]).map(meal => <button type="button" key={meal} aria-pressed={meals.includes(meal)}
            onClick={() => chooseMeals(meals.includes(meal) ? meals.filter(m => m !== meal) : [...meals, meal])}>{meal}<br/>{money(prices[meal])}</button>)}
          <button type="button" aria-pressed={meals.length === 3} onClick={() => chooseMeals(['Breakfast','Lunch','Dinner'])}>Full day<br/>₹2,500</button>
        </div>}
        <div>
          <label>Amount (₹)<input type="number" required min={1} max={1000000} step={1} value={amount}
            onChange={e => { setAmount(e.target.value); setMeals([]); }}/></label>
          <div className="gift-options">
            {(!compact && config?.presets || ['500','1000','2000','5000']).map(value =>
              <button key={value} type="button" aria-pressed={amount === value} onClick={() => { setAmount(value); setMeals([]); }}>{money(Number(value))}</button>)}
          </div>
        </div>
        {!compact && <>
          {config && <label key={cause}>{config.noteLabel}<input name="note" maxLength={120}/></label>}
          <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
          <div className="gift-pair">
            <label>Email address<input name="email" autoComplete="email" type="email" required maxLength={200}/></label>
            <label>Phone number<input name="phone" autoComplete="tel" type="tel" pattern="[+]?([0-9 \(\)\-]){7,24}" required minLength={7} maxLength={25}/></label>
          </div>
          <label className="gift-consent"><input name="consent" type="checkbox" required/><span>I agree to the <a href={url("/privacy")} target="_blank" rel="noopener noreferrer">privacy policy</a>.</span></label>
        </>}
        <button className="gift-action">{busy ? 'Saving…' : compact ? 'Continue to donation' : 'Continue to payment'}<ArrowRight size={18}/></button>
      </fieldset>
    </form>
    {step === 'transfer' && <>
      <button className="gift-edit" disabled={busy} onClick={() => changeStep('details')}>Edit details</button>
      <div className="gift-options">
        <button disabled={busy} aria-pressed={method === 'upi'} onClick={() => setMethod('upi')}><QrCode size={17}/>UPI / QR</button>
        <button disabled={busy} aria-pressed={method === 'bank_transfer'} onClick={() => setMethod('bank_transfer')}><Landmark size={17}/>Bank transfer</button>
      </div>
      <TransferDetails amount={Number(amount)} method={method}/>
      <form method="post" onSubmit={submit}>
        <label>Transaction ID or UTR<input name="reference" disabled={busy} required pattern="[a-zA-Z0-9]{6,35}" maxLength={35} placeholder="Enter after payment" autoComplete="off"/></label>
        <button className="gift-action" disabled={busy}>{busy ? 'Submitting…' : 'Submit payment reference'}</button>
      </form>
    </>}
    {step === 'sent' && <div role="status"><CheckCircle2 size={32}/><p>Your {total} transfer is pending verification. Please keep your bank receipt. Contact the team with your reference, date and amount to request a receipt after verification.</p><a href={url("/contact")}>Contact Hill Charity</a></div>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
