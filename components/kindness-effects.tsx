'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Heart } from 'lucide-react';

export function DonationCelebration() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVisible(false); return; }
    const timer = setTimeout(() => setVisible(false), 2800);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return <div className="donation-celebration" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <span key={i} className="celebration-piece" style={{ left: `${5 + (i * 37 % 90)}%`, '--drift': `${(i % 5 - 2) * 14}px`, '--turn': `${i % 2 ? 240 : -210}deg`, animationDelay: `${i % 6 * .09}s`, backgroundColor: ['#c9a754', '#8db5a0', '#e5d9a9', '#dca08b'][i % 4], borderRadius: i % 3 === 0 ? '50%' : '1px' } as CSSProperties}/>)}</div>;
}

export function KindnessHeart() {
  const [liked, setLiked] = useState(false); const [burst, setBurst] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function like() {
    if (timer.current) clearTimeout(timer.current);
    setLiked(current => !current);
    if (liked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setBurst(0); return; }
    setBurst(current => current + 1);
    timer.current = setTimeout(() => { setBurst(0); timer.current = null; }, 1400);
  }
  return <button type="button" className={`support-icon kindness-button ${liked ? 'liked' : ''}`} aria-label={liked ? 'Unlike this cause' : 'Like this cause'} aria-pressed={liked} onClick={like}>
    <Heart className="kindness-main-heart" size={46} strokeWidth={1.3} fill={liked ? 'currentColor' : 'none'}/>
    {burst > 0 && <span key={burst} className="kindness-burst" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <Heart key={i} size={13 + i % 3 * 3} fill="currentColor" style={{ '--heart-drift': `${(i - 2) * 19}px`, animationDelay: `${i * .06}s` } as CSSProperties}/>)}</span>}
  </button>;
}

export function WhatsAppIcon() {
  return <svg className="whatsapp-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.9 11.9 0 0 0 12.05 0C5.46 0 .1 5.36.1 11.95c0 2.1.55 4.15 1.6 5.96L0 24l6.25-1.64a11.95 11.95 0 0 0 5.8 1.48h.01c6.59 0 11.95-5.36 11.95-11.95 0-3.19-1.24-6.18-3.49-8.41ZM12.06 21.82a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.9 9.9 0 0 1-1.51-5.26c0-5.48 4.46-9.94 9.94-9.94a9.86 9.86 0 0 1 7.03 2.91 9.88 9.88 0 0 1 2.91 7.03c0 5.48-4.46 9.94-9.94 9.94Zm5.45-7.44c-.3-.15-1.77-.87-2.04-.97-.28-.1-.48-.15-.68.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.77-1.65-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.68-1.63-.93-2.23-.24-.58-.49-.5-.68-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5s1.07 2.9 1.22 3.1c.15.2 2.1 3.21 5.1 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>;
}
