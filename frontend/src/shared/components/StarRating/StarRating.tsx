// Lucian UX/UI Prompt #016 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#016
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import './star-rating.css';

export interface StarRatingProps {
 value: number | null;
 onChange?: (value: number) => void;
 readOnly?: boolean;
 disabled?: boolean;
 min?: 0 | 1;
 label?: string;
 ariaLabel?: string;
 labelledBy?: string;
 describedBy?: string;
 id?: string;
 size?: 'default' | 'small' | 'summary';
 showLabel?: boolean;
 showValue?: boolean;
 showWord?: boolean;
 reveal?: boolean;
}
const WORDS = ['Chọn số sao', 'Kém', 'Trung bình', 'Tốt', 'Rất tốt', 'Tuyệt vời'];
const COLORS = ['var(--ux-ink-3)', '#E5484D', '#F07A3E', '#E8A317', '#2FB37A', '#7B61FF'];
export const STAR_RATING_PATH = 'M26 4.5l6.4 13.2 14.4 2-10.5 10.1 2.6 14.3L26 37.3l-12.9 6.8 2.6-14.3L5.2 19.7l14.4-2z';
export default function StarRating({ value, onChange, readOnly = !onChange, disabled = false, min = 0, label = 'Đánh giá', ariaLabel, labelledBy, describedBy, id, size = 'default', showLabel = false, showValue = true, showWord = !readOnly, reveal = true }: StarRatingProps) {
 const uid = useId().replace(/:/g, '');
 const gradient = 'u016-g-' + uid;
 const score = value !== null && Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;
 const target = reveal ? score : 0;
 const previous = useRef(target);
 const [filled, setFilled] = useState(target);
 const [preview, setPreview] = useState(0);
 const [pops, setPops] = useState<Set<number>>(new Set());
 const word = WORDS[Math.round(score)];
 const [oldWord, setOldWord] = useState(word);
 const [wordMoving, setWordMoving] = useState(false);
 useEffect(() => {
  if (oldWord === word) { setWordMoving(false); return; }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setOldWord(word); setWordMoving(false); return; }
  setWordMoving(true);
  const timer = window.setTimeout(() => { setOldWord(word); setWordMoving(false); }, 500);
  return () => window.clearTimeout(timer);
 }, [word, oldWord]);
 useEffect(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timers: number[] = [];
  const before = previous.current;
  previous.current = target;
  setPops(new Set());
  function finish() { timers.forEach(window.clearTimeout); setFilled(target); setPops(new Set()); }
  if (readOnly || preference.matches || target <= before) setFilled(target);
  else {
   setFilled(Math.min(before, target));
   for (let index = Math.floor(before); index < Math.ceil(target); index++) timers.push(window.setTimeout(() => {
    setFilled(Math.min(index + 1, target));
    setPops(current => new Set(current).add(index));
   }, (index - Math.floor(before)) * 70));
  }
  const changed = () => { if (preference.matches) finish(); };
  preference.addEventListener('change', changed);
  return () => { timers.forEach(window.clearTimeout); preference.removeEventListener('change', changed); };
 }, [target, readOnly]);
 function select(next: number) { if (!readOnly && !disabled) { setPreview(0); onChange?.(Math.max(min, Math.min(5, next))); } }
 function keyDown(event: KeyboardEvent<HTMLElement>) {
  if (readOnly || disabled) return;
  const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
  if (delta) { event.preventDefault(); select(score + delta); }
  else if (event.key === 'Home') { event.preventDefault(); select(min); }
  else if (event.key === 'End') { event.preventDefault(); select(5); }
  else if (/^[0-5]$/.test(event.key)) { event.preventDefault(); select(Number(event.key)); }
 }
 const ratingText = value === null ? 'Chưa có dữ liệu đánh giá' : score ? score.toFixed(1) + ' trên 5 sao, ' + word : 'Chưa đánh giá';
 return <span className="u016" data-size={size} data-readonly={readOnly} data-disabled={disabled}>
  {showLabel && <span className="u016-q">{label}</span>}
  <span id={id} className="u016-stars" role={readOnly ? 'img' : 'slider'} tabIndex={readOnly || disabled ? undefined : 0} aria-label={ariaLabel ?? (readOnly ? label + ': ' + ratingText : labelledBy ? undefined : label)} aria-labelledby={labelledBy} aria-describedby={describedBy} aria-valuemin={readOnly ? undefined : min} aria-valuemax={readOnly ? undefined : 5} aria-valuenow={readOnly ? undefined : score} aria-valuetext={readOnly ? undefined : ratingText} aria-disabled={disabled || undefined} onKeyDown={keyDown} onPointerLeave={() => setPreview(0)}>
   <svg width="0" height="0" className="u016-defs" aria-hidden="true"><defs><linearGradient id={gradient} x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stopColor="#FFD66B" /><stop offset=".6" stopColor="#FFAA2C" /><stop offset="1" stopColor="#FF7A45" /></linearGradient></defs></svg>
   {[0,1,2,3,4].map(index => {
    const fraction = Math.max(0, Math.min(1, filled - index));
    const pre = !readOnly && !disabled && index < preview && index >= score;
    return <span key={index} className={'u016-s' + (pre ? ' is-pre' : fraction > 0 ? ' is-on' : '') + (pops.has(index) ? ' is-pop' : '')} aria-hidden="true" onPointerEnter={() => { if (!readOnly && !disabled) setPreview(index + 1); }} onClick={() => select(index + 1)} style={{ '--index': index } as CSSProperties}>
     <svg viewBox="0 0 52 52"><defs><clipPath id={uid + '-clip-' + index}><rect width={52 * (pre ? 1 : fraction)} height="52" /></clipPath></defs><path className="bg" d={STAR_RATING_PATH} strokeLinejoin="round" /><g clipPath={'url(#' + uid + '-clip-' + index + ')'}><path className="fg" d={STAR_RATING_PATH} style={{ fill: 'url(#' + gradient + ')' }} /></g></svg>
     {[0,1,2,3,4].map(spark => <i key={spark} style={{ '--a': spark * 72 + 'deg' } as CSSProperties} />)}
    </span>;
   })}
  </span>
  {(showValue || showWord) && <span className="u016-out" aria-hidden="true">{showValue && <span className="u016-score" style={{ color: COLORS[Math.round(score)] }}>{value === null ? '—' : score.toFixed(1)}{size !== 'default' && value !== null ? '/5' : ''}</span>}{showWord && <span className="u016-word"><span style={{ color: COLORS[Math.round(score)], transform: wordMoving ? 'translateY(-100%)' : 'none', opacity: wordMoving ? 0 : 1 }}>{oldWord}</span>{wordMoving && <span className="u016-word-enter" key={word} style={{ color: COLORS[Math.round(score)] }}>{word}</span>}</span>}</span>}
 </span>;
}
