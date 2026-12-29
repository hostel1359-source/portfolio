'use client';
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      setEnabled(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const wrap = wrapRef.current;
    const labelEl = labelRef.current;
    if (!dot || !ring || !wrap || !labelEl) return;

    const dotX = gsap.quickTo(dot, 'x', { duration: 0.05, ease: 'power2.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.05, ease: 'power2.out' });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.2, ease: 'power3.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.2, ease: 'power3.out' });

    const onMove = (e: MouseEvent) => {
      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);
    };

    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const curNode = target?.closest<HTMLElement>('[data-cur]');
      const curText = curNode?.dataset.cur?.trim() ?? '';
      if (curText) {
        labelEl.textContent = curText.toUpperCase();
        wrap.classList.add('cur-lbl');
        wrap.classList.remove('cur-hov');
        return;
      }
      wrap.classList.remove('cur-lbl');
      const interactive = Boolean(target?.closest('a, button, [data-hover]'));
      wrap.classList.toggle('cur-hov', interactive);
    };

    const onDown = () => wrap.classList.add('cur-down');
    const onUp = () => wrap.classList.remove('cur-down');

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseover', onOver, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseover', onOver);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div ref={wrapRef} className="lab-cur" aria-hidden="true">
      <div ref={dotRef} className="lab-cur-dot" />
      <div ref={ringRef} className="lab-cur-ring">
        <span ref={labelRef} />
      </div>
    </div>
  );
}
