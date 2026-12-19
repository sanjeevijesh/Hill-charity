import { useState } from 'react';
import { Copy, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { WhatsAppIcon } from './kindness-effects';


export function whatsappNumber(links: { href: string }[]) {
  for (const { href } of links) {
    if (!URL.canParse(href)) continue;
    const url = new URL(href);
    if (!/^(?:(?:www\.)?(?:wa\.me|wasap\.my|whatsapp\.com)|api\.whatsapp\.com)$/.test(url.hostname)) continue;
    const phone = (url.searchParams.get('phone') || url.pathname.slice(1)).replace(/[+\s-]/g, '').replace(/\/$/, '');
    if (/^[1-9]\d{6,14}$/.test(phone)) return phone;
  }
}

export function WhatsAppChat({ phone }: { phone: string }) {
  return <>
    <button className="wa-launch" popoverTarget="wa-options" aria-label="Chat on WhatsApp"><WhatsAppIcon/></button>
    <div id="wa-options" popover="auto">
      <button popoverTarget="wa-options" popoverTargetAction="hide" aria-label="Close WhatsApp"><X size={18}/></button>
      <strong>Chat with Hill Charity</strong>
      {['Donations', 'Volunteering', 'General enquiry'].map(topic =>
        <a key={topic} target="_blank" rel="noopener noreferrer" href={'https://wa.me/' + phone + '?text=' + encodeURIComponent(topic === 'General enquiry' ? 'Hello Hill Charity, I have a question.' : 'Hello Hill Charity, I’d like to know more about ' + topic.toLowerCase() + '.')}>
          <WhatsAppIcon/>{topic}
        </a>)}
    </div>
  </>;
}

const fields = [
  ['Account holder', 'Hill Organisation for Peoples Education'],
  ['Account number', '919010013069384'],
  ['IFSC', 'UTIB0003601'],
  ['Bank', 'Axis Bank'],
  ['Branch', 'Tirunelveli, KTC Nagar'],
  ['Branch code', '003601'],
] as const;
const upiId = 'brinahsharmilah-1@okicici';

function openGooglePay(query: string) {
  if (/Android/i.test(navigator.userAgent)) {
    window.location.href = 'intent://pay?' + query + '#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end';
  } else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    window.location.href = 'gpay://upi/pay?' + query;
  } else {
    document.getElementById('upi-details')?.showPopover();
  }
}

export function TransferDetails({ amount, method }: { amount: number; method: 'upi' | 'bank_transfer' }) {
  // Both the QR and app links use the supplied payee and the donor's amount.
  const query = 'pa=' + upiId + '&pn=Brinah%20Sharmilah&aid=uGICAgICt7tfIWg&am=' + amount.toFixed(2) + '&cu=INR';
  const upi = 'upi://pay?' + query;
  const [status, setStatus] = useState('');
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(label + ' copied');
    } catch {
      setStatus('Select the value to copy it manually.');
    }
  }
  return <div className="gift-transfer">
    {method === 'upi' ? <>
      <button className="gift-qr" onClick={() => openGooglePay(query)} aria-label="Open Google Pay or enlarge QR">
        <QRCodeSVG value={upi} size={180} marginSize={4}/>
      </button>
      <strong>Brinah Sharmilah</strong>
      <div>{upiId}<button aria-label="Copy UPI ID" onClick={() => copy('UPI ID', upiId)}><Copy size={16}/></button></div>
      <a href={upi}>Open in a UPI app</a>
      <div id="upi-details" popover="auto">
        <button popoverTarget="upi-details" popoverTargetAction="hide" aria-label="Close payment details"><X size={18}/></button>
        <strong>Scan to pay ₹{amount.toLocaleString('en-IN')}</strong>
        <QRCodeSVG value={upi} size={260} marginSize={4}/>
        <span>Brinah Sharmilah</span>
      </div>
    </> : <dl>{fields.map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value}<button aria-label={'Copy ' + label} onClick={() => copy(label, value)}><Copy size={16}/></button></dd>
    </div>)}</dl>}
    <small role="status">{status}</small>
  </div>;
}
