'use client';

import { useCallback, useEffect, useState } from 'react';
import { PERSONAL } from '@/data/personal';
import { CORRIDOR_PROJECTS, PROJECTS } from '@/data/projects';
import { SKILLS } from '@/data/skills';
import { PAVILIONS } from '@/world/layout';
import { enterRoom, goTo, rt, setUI } from '@/world/store';

/**
 * Real page content, fixed over the 3D. The director fades each block by writing one CSS
 * variable; focusing something inside a hidden block walks you to it.
 */
function Caption({
  from,
  to,
  rest,
  className = '',
  style,
  children,
  label,
}: {
  from: number;
  to: number;
  rest: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  label: string;
}) {
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (el) rt.captions.push({ el, from, to, shown: 0 });
      else rt.captions = rt.captions.filter((c) => c.el.isConnected);
    },
    [from, to]
  );
  return (
    <section
      ref={ref}
      aria-label={label}
      className={`cap ${className}`}
      style={style}
      onFocusCapture={() => {
        if (rt.p < from - 0.01 || rt.p > to + 0.01) goTo(rest);
      }}
    >
      {children}
    </section>
  );
}

interface Live {
  repos: number;
  stars: number;
  languages: string[];
}

export default function Captions() {
  const [live, setLive] = useState<Live | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let on = true;
    fetch('/api/github')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (on && d?.user && Array.isArray(d.repos)) {
          setLive({ repos: d.user.public_repos ?? d.repos.length, stars: d.totalStars ?? 0, languages: d.languages ?? [] });
        }
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PERSONAL.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the address is on screen either way */
    }
  };

  const languages = Array.from(new Set(PROJECTS.map((p) => p.language).filter(Boolean)));

  return (
    <main className="caps">
      <Caption label="Introduction" from={-1} to={0.024} rest={0} className="cap--card cap--left cap--hero" style={{ '--c': '#f8ecdd', '--t': '#1b1233' } as React.CSSProperties}>
        <h1 className="sr-only">Manvesh, developer</h1>
        <p className="lede">I build AI agents that fix and test code, and the systems that keep them honest.</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => goTo(0.158)}>
            Start walking
          </button>
          <span>or just scroll</span>
        </div>
      </Caption>

      <Caption label="About" from={0.138} to={0.182} rest={0.158} className="cap--card cap--left" style={{ '--c': '#f8ecdd', '--t': '#1b1233' } as React.CSSProperties}>
        <h2>Hi, I&rsquo;m Manvesh.</h2>
        <p>{PERSONAL.bio.replace(/^Hi, I'm Manvesh\.\s*/, '')}</p>
        <ul className="sr-only">
          {PERSONAL.interests.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Caption>

      {PAVILIONS.map((v, i) => {
        const p = CORRIDOR_PROJECTS[i];
        const onLight = v.index === 2;
        return (
          <Caption
            key={v.id}
            label={p.title}
            from={v.rest - 0.021}
            to={v.rest + 0.028}
            rest={v.rest}
            className={`cap--card ${v.side === 1 ? 'cap--left' : 'cap--right'}`}
            style={{ '--c': v.wall, '--t': onLight ? '#1b1233' : '#ffffff' } as React.CSSProperties}
          >
            <h2>{p.title}</h2>
            <p>{p.description}.</p>
            {p.proof && (
              <p className="fact">
                <strong>{p.proof.value}</strong> {p.proof.label}
              </p>
            )}
            <div className="row">
              <button type="button" className="btn" onClick={() => enterRoom(v.id)}>
                Step inside
              </button>
              <a className="link" href={p.githubUrl} target="_blank" rel="noopener noreferrer">
                View on GitHub
              </a>
            </div>
          </Caption>
        );
      })}

      <Caption label="Skills" from={0.738} to={0.786} rest={0.768} className="cap--steps">
        <h2>Languages I write</h2>
        <ul className="sr-only">
          {SKILLS.map((s) => (
            <li key={s.name}>{s.name}</li>
          ))}
        </ul>
      </Caption>

      <Caption label="Repositories" from={0.862} to={0.908} rest={0.885} className="cap--card cap--left" style={{ '--c': '#1b1233', '--t': '#f8ecdd' } as React.CSSProperties}>
        <h2>Nine repos, lights on</h2>
        <p>
          {live
            ? `${live.repos} public repositories and ${live.stars} ${live.stars === 1 ? 'star' : 'stars'} on GitHub right now, in ${live.languages.slice(0, 4).join(', ')}.`
            : `Written in ${languages.join(', ')}.`}{' '}
          Pick a window to read how one works.
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={() => setUI({ archive: 'all' })}>
            See all projects
          </button>
          <a className="link" href={PERSONAL.github} target="_blank" rel="noopener noreferrer">
            github.com/{PERSONAL.username}
          </a>
        </div>
      </Caption>

      <Caption label="Contact" from={0.972} to={2} rest={1} className="cap--end">
        <h2>{PERSONAL.cta}</h2>
        <dl className="details">
          <div>
            <dt>Name</dt>
            <dd>
              {PERSONAL.name}, {PERSONAL.title.toLowerCase()}
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${PERSONAL.email}`}>{PERSONAL.email}</a>
            </dd>
          </div>
          <div>
            <dt>GitHub</dt>
            <dd>
              <a href={PERSONAL.github} target="_blank" rel="noopener noreferrer">
                github.com/{PERSONAL.username}
              </a>
            </dd>
          </div>
          <div>
            <dt>Builds</dt>
            <dd>AI agents, developer tools and sandboxed job queues</dd>
          </div>
        </dl>
        <div className="row">
          <a className="btn btn--sun" href={`mailto:${PERSONAL.email}`}>
            Email me
          </a>
          <button type="button" className="link" onClick={copyEmail}>
            {copied ? 'Copied' : 'Copy email address'}
          </button>
        </div>
      </Caption>
    </main>
  );
}
