import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import 'regenerator-runtime/runtime.js';
import sharp from 'sharp';
import type { Site } from './model';

export type ReceiptDonation = { id: string; amount: number; currency: string; status: string; order_id: string; payment_id: string; created_at: Date | string; donor: { name: string; email: string; phone?: string; programme?: string; paymentMode?: string } };
export class ReceiptTextError extends Error {}

export async function createReceipt(donation: ReceiptDonation, settings: Site['settings']) {
  if (donation.status !== 'paid' || !donation.payment_id || donation.currency !== 'INR') throw new Error('Receipt is available for confirmed donations only.');
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const fonts = await Promise.all(['font-2.ttf', 'font-4.ttf', 'NotoSerifTamil-Regular.ttf'].map(async name => doc.embedFont(await readFile(path.join(process.cwd(), 'public/fonts', name)), { subset: true })));
  const [regular, bold, tamil] = fonts;
  const ink = rgb(.09, .25, .22), muted = rgb(.38, .46, .43), line = rgb(.85, .89, .87);
  const segments = (value: string, emphasis = false) => {
    const parts: { text: string; font: PDFFont }[] = [];
    for (const char of value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ')) {
      const preferred = /[\u0b80-\u0bff]/u.test(char) ? tamil : emphasis ? bold : regular;
      const font = preferred.getCharacterSet().includes(char.codePointAt(0)!) ? preferred : regular;
      if (!font.getCharacterSet().includes(char.codePointAt(0)!)) throw new ReceiptTextError('Please contact our team for a receipt in your language.');
      const text = char;
      const last = parts.at(-1);
      if (last?.font === font) last.text += text; else parts.push({ text, font });
    }
    return parts;
  };
  const width = (value: string, size: number, emphasis = false) => segments(value, emphasis).reduce((sum, part) => sum + part.font.widthOfTextAtSize(part.text, size), 0);
  let page = doc.addPage([595.28, 841.89]); let y = 790;
  const draw = (value: string, x: number, at: number, size = 10, emphasis = false, color = ink) => {
    for (const part of segments(value, emphasis)) { page.drawText(part.text, { x, y: at, size, font: part.font, color }); x += part.font.widthOfTextAtSize(part.text, size); }
  };
  const wrap = (value: string, size: number, maxWidth = 499) => {
    const lines: string[] = []; let current = '';
    for (const word of value.replace(/\s+/g, ' ').trim().split(' ')) {
      const candidate = current ? current + ' ' + word : word;
      if (width(candidate, size) <= maxWidth) { current = candidate; continue; }
      if (current) { lines.push(current); current = ''; }
      for (const char of Array.from(word)) { if (width(current + char, size) > maxWidth && current) { lines.push(current); current = ''; } current += char; }
    }
    if (current) lines.push(current);
    return lines;
  };
  const room = (height: number) => { if (y - height < 100) { page = doc.addPage([595.28, 841.89]); y = 790; draw('Donation acknowledgement - continued', 48, y, 13, true); y -= 35; } };
  const paragraph = (value: string, size = 10, color = ink) => { for (const text of wrap(value, size)) { room(17); draw(text, 48, y, size, false, color); y -= 17; } };
  // Resolve only controlled local paths. Never fetch an arbitrary logo URL on the server.
  let logoPath = path.join(process.cwd(), 'public/media/legacy/img-logo-logo.png');
  if (/^\/media\/legacy\/[a-zA-Z0-9_.-]+$/.test(settings.logo)) logoPath = path.join(process.cwd(), 'public', settings.logo);
  if (/^\/media\/uploads\/[a-zA-Z0-9_.-]+$/.test(settings.logo)) logoPath = path.join(process.cwd(), '.local/uploads', path.basename(settings.logo));
  try { const logo = await doc.embedPng(await sharp(await readFile(logoPath), { limitInputPixels: 40_000_000 }).resize({ width: 500, height: 160, fit: 'inside', withoutEnlargement: true }).png().toBuffer()); const scale = Math.min(220 / logo.width, 65 / logo.height); page.drawImage(logo, { x: 48, y: y - logo.height * scale + 8, width: logo.width * scale, height: logo.height * scale }); } catch { draw(settings.name, 48, y - 20, 18, true); }
  draw('DONATION ACKNOWLEDGEMENT', 310, 775, 10, true); y = 695;
  if (donation.donor.paymentMode === 'test') { page.drawRectangle({ x: 48, y: y - 12, width: 499, height: 32, color: rgb(.96, .93, .83) }); draw('NOT A VALID DONATION RECEIPT', 60, y, 10, true); y -= 55; }
  draw('Thank you for your contribution.', 48, y, 21, true); y -= 32;
  paragraph('Your kindness supports care, education, and hope in our community.', 11, muted); y -= 14;
  draw(new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(donation.amount / 100), 48, y, 29, true); y -= 43;
  const row = (label: string, value: string) => { const lines = wrap(value, 10, 342); room(10 + lines.length * 15); page.drawLine({ start: { x: 48, y: y + 5 }, end: { x: 547, y: y + 5 }, color: line, thickness: .7 }); y -= 10; draw(label.toUpperCase(), 48, y, 8, true, muted); for (const text of lines) { draw(text, 205, y); y -= 15; } y -= 7; };
  row('Donation reference', donation.id);
  row('Payment reference', donation.payment_id);
  row('Order reference', donation.order_id);
  row('Donor', donation.donor.name);
  row('Email', donation.donor.email);
  if (donation.donor.phone) row('Phone', donation.donor.phone);
  row('Purpose', donation.donor.programme || 'General support');
  row('Date issued', new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long', timeStyle: 'short' }) + ' IST');
  row('Organisation', settings.legalName);
  row('Registration', settings.registration);
  paragraph(settings.address, 9, muted);
  paragraph([settings.email, ...settings.phones].join(' | '), 9, muted);
  for (const [index, sheet] of doc.getPages().entries()) { page = sheet; draw('Payment acknowledgement. This document is not an 80G tax certificate.', 48, 56, 8, false, muted); draw(`Page ${index + 1} of ${doc.getPageCount()}`, 460, 38, 8, false, muted); }
  doc.setTitle(`${settings.name} donation ${donation.id}`); doc.setAuthor(settings.legalName); doc.setSubject('Confirmed donation payment acknowledgement');
  return doc.save();
}
