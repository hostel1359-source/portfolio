'use client';
import { PERSONAL } from '@/data/personal';
import { PROJECTS } from '@/data/projects';
import { SKILLS, SKILL_CATEGORIES } from '@/data/skills';

export default function WebGLFallback() {
  return (
    <div className="min-h-screen vamsi-grid bg-paper text-ink font-sans selection:bg-accent-blue/20 overflow-x-hidden">
      <main className="max-w-5xl mx-auto px-6 py-24 space-y-28">
        {/* Hero */}
        <section className="min-h-[65vh] flex flex-col justify-center items-start">
          <h1 className="text-6xl md:text-8xl font-display italic tracking-tight text-ink">
            {PERSONAL.name}
          </h1>
          <p className="mt-4 text-xl md:text-2xl text-ink-light font-normal max-w-2xl">
            {PERSONAL.tagline}
          </p>
          <p className="mt-8 font-mono text-xs bg-accent-butter border-2 border-ink px-3 py-1.5 rounded uppercase tracking-widest shadow-[3px_3px_0_#2a251f]">
            {PERSONAL.motto}
          </p>
        </section>

        {/* About */}
        <section>
          <h2 className="font-pixel text-xs text-accent-blue uppercase tracking-widest mb-8">About</h2>
          <div className="grid md:grid-cols-2 gap-12 p-8 bg-paper-light border-2 border-ink rounded-xl shadow-[6px_6px_0_#2a251f]">
            <p className="text-lg text-ink leading-relaxed">
              {PERSONAL.bio}
            </p>
            <div>
              <h3 className="font-mono text-xs text-ink-light uppercase tracking-widest mb-4">Interests</h3>
              <ul className="space-y-2">
                {PERSONAL.interests.map((interest, i) => (
                  <li key={i} className="flex items-center gap-3 text-ink">
                    <span className="w-2 h-2 bg-accent-violet rounded-full border border-ink" />
                    {interest}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Projects */}
        <section>
          <h2 className="font-pixel text-xs text-accent-blue uppercase tracking-widest mb-8">
            Selected Works ({PROJECTS.length})
          </h2>
          <div className="grid gap-8">
            {PROJECTS.map((project, i) => (
              <div key={project.id} className="p-8 bg-paper-light border-2 border-ink rounded-xl shadow-[6px_6px_0_#2a251f]">
                <div className="flex items-center justify-between font-mono text-xs text-ink-light mb-4">
                  <span>
                    {(i + 1).toString().padStart(2, '0')} / {PROJECTS.length.toString().padStart(2, '0')}
                  </span>
                  {project.language && <span className="font-bold text-accent-blue">{project.language}</span>}
                </div>
                <h3 className="text-4xl font-display mb-3 text-ink">{project.title}</h3>
                <p className="text-ink-light mb-4">{project.longDescription}</p>
                {project.proof && (
                  <p className="inline-block font-mono text-xs bg-accent-butter border border-ink px-2.5 py-1 rounded mb-6">
                    <strong>{project.proof.value}</strong> — {project.proof.label}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mb-8">
                  {project.technologies.map(tech => (
                    <span key={tech} className="px-3 py-1 rounded border border-ink bg-paper text-xs font-mono text-ink">
                      {tech}
                    </span>
                  ))}
                </div>
                <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-4 py-2 bg-accent-blue text-paper border-2 border-ink rounded font-mono text-xs font-bold shadow-[3px_3px_0_#2a251f]">
                  VIEW SOURCE ↗
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Skills */}
        <section>
          <h2 className="font-pixel text-xs text-accent-blue uppercase tracking-widest mb-8">Technologies</h2>
          <div className="grid md:grid-cols-2 gap-12 p-8 bg-paper-light border-2 border-ink rounded-xl shadow-[6px_6px_0_#2a251f]">
            {Object.entries(SKILL_CATEGORIES).map(([key, label]) => {
              const categorySkills = SKILLS.filter(s => s.category === key);
              if (categorySkills.length === 0) return null;
              return (
                <div key={key}>
                  <h3 className="font-mono text-xs text-accent-blue uppercase tracking-widest mb-4">{label.label}</h3>
                  <ul className="space-y-3">
                    {categorySkills.map(skill => (
                      <li key={skill.name} className="flex items-center justify-between text-ink">
                        <span>{skill.name}</span>
                        <span className="text-xs font-mono text-ink-light">{Math.round(skill.level * 10)}/10</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Contact */}
        <section className="py-16 flex flex-col items-center text-center border-t-2 border-ink">
          <h2 className="text-4xl md:text-5xl font-display italic mb-10 text-ink">{PERSONAL.cta}</h2>
          <div className="flex gap-6">
            <a href={`mailto:${PERSONAL.email}`} className="px-8 py-4 bg-accent-blue text-paper border-2 border-ink rounded-lg shadow-[4px_4px_0_#2a251f] font-mono text-sm font-bold uppercase tracking-wide">
              Email Me
            </a>
            <a href={PERSONAL.github} target="_blank" rel="noopener noreferrer" className="px-8 py-4 bg-paper-light text-ink border-2 border-ink rounded-lg shadow-[4px_4px_0_#2a251f] font-mono text-sm font-bold uppercase tracking-wide">
              GitHub ↗
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
