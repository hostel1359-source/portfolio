'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { SECTION_IDS } from '@/lib/constants';
import {
  ABOUT_START,
  CONTACT_START,
  GITHUB_START,
  PROJECTS_START,
  SKILLS_START,
  getActiveSectionIndex,
} from '@/lib/corridor-layout';
import type { ScrollSubscriber } from '@/hooks/useScrollProgress';

/**
 * Side-view flight profile pinned under the status bar.
 * Scroll = flight: the plane rolls down the HALL runway, climbs, cruises over
 * every section waypoint, then descends, flares and lands at KNOCK.
 * Everything is driven by direct DOM writes from the scroll subscriber
 * (transform + one SVG attribute), so it never re-renders React.
 */

const STRIP_H = 72;
const GROUND_Y = 58; // px from strip top
const PLANE_W = 52;
const PLANE_H = 22;
const EDGE = 8; // runway inset
const FLY_H = GROUND_Y - PLANE_H - 4; // cruise altitude in px

const ROLL_END = 0.02;
const CLIMB_END = 0.14;
const DESCENT_START = 0.84;
const TOUCHDOWN = 0.975;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** 0 = wheels on the runway, 1 = cruise ceiling. */
function altitude(p: number): number {
  if (p <= ROLL_END) return 0;
  if (p < CLIMB_END) return smooth((p - ROLL_END) / (CLIMB_END - ROLL_END));
  if (p < DESCENT_START) {
    // gentle porpoise so the cruise feels alive
    return 0.93 + 0.07 * Math.sin(((p - CLIMB_END) / (DESCENT_START - CLIMB_END)) * Math.PI * 3);
  }
  if (p < TOUCHDOWN) return 0.93 * (1 - smooth((p - DESCENT_START) / (TOUCHDOWN - DESCENT_START)));
  return 0;
}

function phaseOf(p: number): string {
  if (p <= ROLL_END) return p < 0.004 ? 'READY · RWY 01' : 'TAKEOFF ROLL';
  if (p < CLIMB_END) return 'CLIMB';
  if (p < DESCENT_START) return 'CRUISE';
  if (p < TOUCHDOWN) return 'DESCENT';
  return p > 0.995 ? 'LANDED · KNOCK' : 'ROLLOUT';
}

const WAYPOINTS = [
  { label: 'HALL', at: 0 },
  { label: 'ABOUT', at: ABOUT_START },
  { label: 'DOORS', at: PROJECTS_START },
  { label: 'STACK', at: SKILLS_START },
  { label: 'GITHUB', at: GITHUB_START },
  { label: 'KNOCK', at: Math.min(1, CONTACT_START) },
];

export default function FlightPath({ subscribe }: { subscribe: (cb: ScrollSubscriber) => () => void }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<SVGSVGElement>(null);
  const gearRef = useRef<SVGGElement>(null);
  const flownRef = useRef<SVGRectElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const wpRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const widthRef = useRef(1200);

  // Planned route, sampled once (viewBox 1000 x STRIP_H, stretched to the track width)
  const routeD = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const p = i / 160;
      const y = GROUND_Y - PLANE_H / 2 + 2 - altitude(p) * FLY_H;
      pts.push(`${i === 0 ? 'M' : 'L'}${(p * 1000).toFixed(1)} ${y.toFixed(2)}`);
    }
    return pts.join(' ');
  }, []);

  useEffect(() => {
    const measure = () => {
      widthRef.current = stripRef.current?.clientWidth ?? window.innerWidth;
    };
    measure();
    window.addEventListener('resize', measure);

    let lastReadout = '';
    let lastActive = -1;
    let gearDown = true;

    const unsubscribe = subscribe((raw) => {
      const p = Math.min(1, Math.max(0, raw));
      const track = widthRef.current - EDGE * 2 - PLANE_W;
      const alt = altitude(p);

      // pitch from the slope of the altitude curve (screen space)
      const e = 0.004;
      const dy = (altitude(Math.min(1, p + e)) - altitude(Math.max(0, p - e))) * FLY_H;
      const dx = Math.max(1, 2 * e * track);
      let pitch = -Math.atan2(dy, dx) * (180 / Math.PI);
      // landing flare: nose up just before touchdown
      if (p > TOUCHDOWN - 0.018 && p < TOUCHDOWN) pitch -= 6 * smooth((p - (TOUCHDOWN - 0.018)) / 0.018);
      // rotation at the end of the takeoff roll
      if (p > ROLL_END - 0.006 && p <= ROLL_END) pitch -= 5 * smooth((p - (ROLL_END - 0.006)) / 0.006);
      pitch = Math.max(-18, Math.min(14, pitch));

      const x = EDGE + p * track;
      const y = GROUND_Y - PLANE_H - alt * FLY_H;
      if (planeRef.current) {
        planeRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }
      if (bodyRef.current) {
        bodyRef.current.style.transform = `rotate(${pitch.toFixed(2)}deg)`;
      }

      // gear retracts in cruise, drops for approach
      const wantGear = alt < 0.35;
      if (wantGear !== gearDown && gearRef.current) {
        gearDown = wantGear;
        gearRef.current.style.opacity = wantGear ? '1' : '0';
        gearRef.current.style.transform = wantGear ? 'translateY(0)' : 'translateY(-3px)';
      }

      flownRef.current?.setAttribute('width', (p * 1000).toFixed(1));

      const ft = Math.round((alt * 32000) / 100) * 100;
      const readout = `${phaseOf(p)} · ${ft.toLocaleString('en-US')} FT`;
      if (readout !== lastReadout && readoutRef.current) {
        lastReadout = readout;
        readoutRef.current.textContent = readout;
        readoutRef.current.style.transform = p > 0.5 ? 'translateX(calc(-100% - 8px))' : `translateX(${PLANE_W + 8}px)`;
      }

      const active = getActiveSectionIndex(p);
      if (active !== lastActive) {
        lastActive = active;
        wpRefs.current.forEach((el, i) => el?.classList.toggle('is-active', i === active));
      }
    });

    return () => {
      unsubscribe();
      window.removeEventListener('resize', measure);
    };
  }, [subscribe]);

  const goTo = (i: number) => {
    document.getElementById(SECTION_IDS[i])?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div ref={stripRef} className="flight-strip" style={{ height: STRIP_H }} aria-label="Flight progress through the portfolio" role="navigation">
      {/* ground line + runways */}
      <div className="flight-ground" style={{ top: GROUND_Y }} />
      <div className="flight-runway" style={{ top: GROUND_Y - 1, left: 0 }} />
      <div className="flight-runway" style={{ top: GROUND_Y - 1, right: 0 }} />

      {/* planned (dashed) + flown (solid) route */}
      <svg
        className="flight-route"
        viewBox={`0 0 1000 ${STRIP_H}`}
        preserveAspectRatio="none"
        style={{ left: EDGE + PLANE_W / 2, width: `calc(100% - ${2 * EDGE + PLANE_W}px)`, height: STRIP_H }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id="flight-flown-clip">
            <rect ref={flownRef} x="0" y="0" width="0" height={STRIP_H} />
          </clipPath>
        </defs>
        <path d={routeD} fill="none" stroke="#2a251f" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
        <path d={routeD} fill="none" stroke="#b4472c" strokeWidth="1.6" strokeDasharray="1 3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" clipPath="url(#flight-flown-clip)" />
      </svg>

      {/* section waypoints */}
      {WAYPOINTS.map((wp, i) => {
        const align = wp.at <= 0.001 ? 'start' : wp.at >= 0.999 ? 'end' : 'center';
        return (
          <button
            key={wp.label}
            ref={(el) => {
              wpRefs.current[i] = el;
            }}
            type="button"
            data-cur="open"
            className={`flight-wp flight-wp--${align}`}
            onClick={() => goTo(i)}
            aria-label={`Fly to ${wp.label.toLowerCase()}`}
            style={{
              top: GROUND_Y - 1,
              left: `calc(${EDGE + PLANE_W / 2}px + (100% - ${2 * EDGE + PLANE_W}px) * ${wp.at})`,
            }}
          >
            <span className="flight-wp-tick" />
            <span className="flight-wp-label">{wp.label}</span>
          </button>
        );
      })}

      {/* the aircraft — side view vintage prop liner */}
      <div ref={planeRef} className="flight-plane" style={{ width: PLANE_W, height: PLANE_H }}>
        <svg ref={bodyRef} className="flight-body" viewBox="0 0 48 20" width={PLANE_W} height={PLANE_H} aria-hidden="true">
          <g ref={gearRef} className="flight-gear">
            <line x1="31" y1="12.5" x2="31.5" y2="17.2" stroke="#2a251f" strokeWidth="1" />
            <circle cx="31.5" cy="18.1" r="1.7" fill="#2a251f" />
            <line x1="9" y1="12.5" x2="7.6" y2="15.4" stroke="#2a251f" strokeWidth="0.8" />
            <circle cx="7.4" cy="16" r="0.9" fill="#2a251f" />
          </g>
          {/* tail fin + stabiliser */}
          <path d="M5.5 7.2 L2.2 1.4 L7.6 1.4 L12.5 7.2 Z" fill="#b4472c" />
          <path d="M2.5 9.6 L11 9.6 L11 11 L3.4 11 Z" fill="#4a4238" />
          {/* fuselage */}
          <path d="M4 10 Q4 7 9.5 7 L34 7 Q42.5 7 46 10 Q42.5 13 34 13 L9.5 13 Q4 13 4 10 Z" fill="#2a251f" />
          {/* cheatline */}
          <rect x="8" y="10.5" width="33" height="0.9" fill="#b4472c" />
          {/* windows + cockpit */}
          {[14, 17.5, 21, 24.5, 28].map((cx) => (
            <circle key={cx} cx={cx} cy="9.2" r="0.85" fill="#efe7d6" />
          ))}
          <path d="M37 8.1 Q41.2 8.1 43.4 9.5 L37 9.5 Z" fill="#efe7d6" />
          {/* low wing (side profile) */}
          <ellipse cx="25" cy="12.4" rx="8.5" ry="1.4" fill="#4a4238" />
          {/* propeller */}
          <circle cx="46.2" cy="10" r="0.9" fill="#2a251f" />
          <ellipse className="flight-prop" cx="46.9" cy="10" rx="0.6" ry="5.2" fill="#2a251f" fillOpacity="0.55" />
        </svg>
        <span ref={readoutRef} className="flight-readout" style={{ transform: `translateX(${PLANE_W + 8}px)` }}>READY · RWY 01 · 0 FT</span>
      </div>
    </div>
  );
}
