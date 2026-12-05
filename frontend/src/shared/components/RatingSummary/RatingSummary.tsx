// Lucian UX/UI Prompt #446 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#446
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import './rating-summary.css';
import StarRating, { STAR_RATING_PATH } from '../StarRating/StarRating';

interface Props { average: number; total: number; distribution: number[] }
type MotionStyle = CSSProperties & { '--k'?: number; '--p'?: number };
const count = (n: number) => n.toLocaleString('vi-VN');
const compactCount = (n: number) => n < 10000 ? count(n) : new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export default function RatingSummary({ average, total, distribution }: Props) {
 const root = useRef<HTMLDivElement>(null);
 const [entered, setEntered] = useState(false);
 const [display, setDisplay] = useState(0);
 const [hovered, setHovered] = useState<number | null>(null);
 const [focused, setFocused] = useState<number | null>(null);
 const active = hovered ?? focused;
 useEffect(() => {
  const element = root.current;
  if (!element) return;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let started = false;
  let stopped = false;
  setEntered(false); setDisplay(0);
  function play() {
   if (started || stopped) return;
   started = true; setEntered(true);
   if (preference.matches) { setDisplay(average); return; }
   const start = performance.now();
   function step(now: number) {
    if (stopped) return;
    const k = Math.min(1, (now - start) / 1000);
    setDisplay(average * (1 - Math.pow(1 - k, 3)));
    if (k < 1) frame = requestAnimationFrame(step);
   }
   frame = requestAnimationFrame(step);
  }
  function reduce() { if (preference.matches) { cancelAnimationFrame(frame); if (started) setDisplay(average); } }
  preference.addEventListener('change', reduce);
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
   if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); play(); }
  }, { threshold: .4 });
  if (observer) observer.observe(element); else play();
  return () => { stopped = true; cancelAnimationFrame(frame); observer?.disconnect(); preference.removeEventListener('change', reduce); };
 }, [average, total]);
 const half = Math.round(average * 2) / 2;
 const max = Math.max(0, ...distribution);
 return <div ref={root} className={'u446' + (entered ? ' is-in' : '')} role="group" aria-label="Tổng quan đánh giá">
  <div className="u446-w">
   <div className="u446-avg">
    <span className="u446-n" aria-hidden="true">{total ? display.toFixed(1) : '—'}</span>
    <span className="u446-st"><StarRating value={total ? half : null} reveal={entered} readOnly size="summary" showValue={false} showWord={false} ariaLabel={total ? 'Được đánh giá ' + average.toFixed(1) + ' trên 5 sao' : 'Chưa có đánh giá'} /></span>
    <span className="u446-dt">{count(total)} đánh giá</span>
   </div>
   <ul className={'u446-ls' + (active !== null ? ' is-hov' : '')} aria-label="Phân bố đánh giá" onPointerLeave={() => setHovered(null)}>
    {distribution.map((n,index) => {
     const percent = total ? Math.round(n / total * 100) : 0;
     return <li className={'u446-row' + (active === index ? ' is-on' : '')} key={5-index} tabIndex={0} aria-label={(5-index) + ' sao: ' + count(n) + ' đánh giá, ' + percent + '%'} onPointerEnter={() => setHovered(index)} onPointerDown={() => setHovered(index)} onFocus={() => setFocused(index)} onBlur={() => setFocused(null)}>
      <span aria-hidden="true">{5-index}<svg viewBox="0 0 52 52"><path d={STAR_RATING_PATH} /></svg></span>
      <span className="u446-bar" aria-hidden="true"><i style={{ '--k': index, '--p': max ? n / max : 0 } as MotionStyle} /></span>
      <span className="u446-v" aria-hidden="true"><b>{percent}%</b><em title={count(n)}>{compactCount(n)}</em></span>
     </li>;
    })}
   </ul>
  </div>
 </div>;
}
