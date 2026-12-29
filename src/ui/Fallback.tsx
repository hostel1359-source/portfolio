'use client';

import { PERSONAL } from '@/data/personal';
import { PROJECTS } from '@/data/projects';
import { SKILLS, SKILL_CATEGORIES, type SkillCategory } from '@/data/skills';

/** The same content as a plain page, for browsers without WebGL. */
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
      <h2>Skills</h2>
      {(Object.keys(SKILL_CATEGORIES) as SkillCategory[]).map((c) => (
        <p key={c}>
          <strong>{SKILL_CATEGORIES[c].label}:</strong> {SKILLS.filter((s) => s.category === c).map((s) => s.name).join(', ')}
        </p>
      ))}
      <h2>{PERSONAL.cta}</h2>
      <p>
        <a href={`mailto:${PERSONAL.email}`}>{PERSONAL.email}</a>
      </p>
    </main>
  );
}
