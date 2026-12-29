'use client';

import { PERSONAL } from '@/data/personal';
import { PROJECTS } from '@/data/projects';
import { SKILLS } from '@/data/skills';

/** The same content as a plain page, only for browsers that cannot draw 3D at all. */
export default function Fallback() {
  return (
    <main className="plain">
      <h1>{PERSONAL.name}</h1>
      <p className="plain__lede">{PERSONAL.bio}</p>
      <h2>Projects</h2>
      <ul>
        {PROJECTS.map((p) => (
          <li key={p.id}>
            <h3>{p.title}</h3>
            <p>{p.longDescription}</p>
            <a href={p.githubUrl}>View on GitHub</a>
          </li>
        ))}
      </ul>
      <h2>Languages</h2>
      <p>{SKILLS.map((s) => s.name).join(', ')}</p>
      <h2>{PERSONAL.cta}</h2>
      <p>
        <a href={`mailto:${PERSONAL.email}`}>{PERSONAL.email}</a>
      </p>
    </main>
  );
}
