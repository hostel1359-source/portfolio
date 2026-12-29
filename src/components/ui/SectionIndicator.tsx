'use client';
import { useRef, useEffect, useState } from 'react';
import gsap from 'gsap';
import { SECTION_IDS, SECTION_LABELS, type SectionId } from '@/lib/constants';

interface SectionIndicatorProps {
  activeSectionIndex: number;
}

export default function SectionIndicator({ activeSectionIndex }: SectionIndicatorProps) {
  const [activeSection, setActiveSection] = useState<string>(SECTION_LABELS[SECTION_IDS[0]]);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const newSection = SECTION_LABELS[SECTION_IDS[activeSectionIndex] as SectionId] ?? 'Home';
    if (newSection !== activeSection && textRef.current) {
      const el = textRef.current;
      gsap.timeline()
        .to(el, { y: 12, opacity: 0, duration: 0.12, ease: 'power2.in' })
        .call(() => setActiveSection(newSection))
        .set(el, { y: -12 })
        .to(el, { y: 0, opacity: 1, duration: 0.2, ease: 'power2.out' });
    }
  }, [activeSectionIndex, activeSection]);

  return (
    <div className="fixed bottom-8 left-8 z-40 hidden md:flex flex-col items-start pointer-events-none">
      <div className="w-10 h-[2px] bg-white/30 mb-2 origin-left" />
      <div className="overflow-hidden h-5">
        <div
          ref={textRef}
          style={{
            fontFamily: 'Inter, -apple-system, sans-serif',
            fontSize: '0.7rem',
            fontWeight: 400,
            letterSpacing: '0.15em',
            textTransform: 'uppercase' as const,
            color: '#d0c8b8',
          }}
        >
          {activeSection}
        </div>
      </div>
    </div>
  );
}
