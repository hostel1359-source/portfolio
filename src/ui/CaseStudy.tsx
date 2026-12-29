'use client';

import { useState } from 'react';
import type { Project } from '@/data/projects';

/** The full write-up for one project. Shared by the room panel and the archive. */
export default function CaseStudy({ project }: { project: Project }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(project.command!);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* command stays selectable */
    }
  };
  return (
    <div className="study">
      <p className="study__lede">{project.description}.</p>
      {project.proof && (
        <p className="study__proof">
          <strong>{project.proof.value}</strong>
          <span>{project.proof.label}</span>
        </p>
      )}
      {project.problem && (
        <>
          <h3>The problem</h3>
          <p>{project.problem}</p>
        </>
      )}
      <h3>How it works</h3>
      {project.how?.length ? (
        <ul>
          {project.how.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      ) : (
        <p>{project.longDescription}</p>
      )}
      {project.command && (
        <div className="cmd">
          <code>{project.command}</code>
          <button type="button" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
      <h3>Built with</h3>
      <p>{project.technologies.join(', ')}</p>
      <a className="btn" href={project.githubUrl} target="_blank" rel="noopener noreferrer">
        View on GitHub
      </a>
    </div>
  );
}
