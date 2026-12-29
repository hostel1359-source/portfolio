export interface Skill {
  name: string;
  category: SkillCategory;
  level: number; // 0-1 proficiency indicator
  orbitRadius: number;
  orbitSpeed: number;
  orbitOffset: number;
  color: string;
}

export type SkillCategory =
  | 'languages'
  | 'frameworks'
  | 'ai-ml'
  | 'blockchain'
  | 'tools';

export const SKILL_CATEGORIES: Record<SkillCategory, { label: string; color: string }> = {
  languages: { label: 'Languages', color: '#2a251f' },
  frameworks: { label: 'Frameworks & Runtime', color: '#b4472c' },
  'ai-ml': { label: 'AI & Agent Systems', color: '#38bdf8' },
  blockchain: { label: 'Blockchain & Systems', color: '#f59e0b' },
  tools: { label: 'Infra, Data & DevOps', color: '#10b981' },
};

export const SKILLS: Skill[] = [
  // Languages
  { name: 'TypeScript', category: 'languages', level: 0.95, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 0, color: '#2a251f' },
  { name: 'Python', category: 'languages', level: 0.95, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 1.0, color: '#2a251f' },
  { name: 'Go', category: 'languages', level: 0.9, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 2.0, color: '#2a251f' },
  { name: 'Rust', category: 'languages', level: 0.75, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 3.0, color: '#2a251f' },
  { name: 'JavaScript', category: 'languages', level: 0.9, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 4.0, color: '#2a251f' },
  { name: 'Batch / PS', category: 'languages', level: 0.85, orbitRadius: 2.5, orbitSpeed: 0.3, orbitOffset: 5.0, color: '#2a251f' },

  // Frameworks & Runtime
  { name: 'React / Next.js', category: 'frameworks', level: 0.9, orbitRadius: 3.5, orbitSpeed: 0.2, orbitOffset: 0.5, color: '#b4472c' },
  { name: 'Node.js / Fastify', category: 'frameworks', level: 0.85, orbitRadius: 3.5, orbitSpeed: 0.2, orbitOffset: 1.7, color: '#b4472c' },
  { name: 'Tokio / Axum', category: 'frameworks', level: 0.75, orbitRadius: 3.5, orbitSpeed: 0.2, orbitOffset: 2.9, color: '#b4472c' },
  { name: 'Electron', category: 'frameworks', level: 0.75, orbitRadius: 3.5, orbitSpeed: 0.2, orbitOffset: 4.1, color: '#b4472c' },
  { name: 'Three.js', category: 'frameworks', level: 0.8, orbitRadius: 3.5, orbitSpeed: 0.2, orbitOffset: 5.3, color: '#b4472c' },

  // AI & Agent Systems
  { name: 'AI Coding Agents', category: 'ai-ml', level: 0.9, orbitRadius: 4.5, orbitSpeed: 0.15, orbitOffset: 0.3, color: '#38bdf8' },
  { name: 'MCP Servers', category: 'ai-ml', level: 0.9, orbitRadius: 4.5, orbitSpeed: 0.15, orbitOffset: 1.8, color: '#38bdf8' },
  { name: 'Anthropic / OpenAI', category: 'ai-ml', level: 0.85, orbitRadius: 4.5, orbitSpeed: 0.15, orbitOffset: 3.3, color: '#38bdf8' },
  { name: 'Agent Verification', category: 'ai-ml', level: 0.85, orbitRadius: 4.5, orbitSpeed: 0.15, orbitOffset: 4.8, color: '#38bdf8' },

  // Blockchain & Systems
  { name: 'Solana', category: 'blockchain', level: 0.8, orbitRadius: 5.5, orbitSpeed: 0.1, orbitOffset: 0, color: '#f59e0b' },
  { name: 'Tor / SOCKS5', category: 'blockchain', level: 0.8, orbitRadius: 5.5, orbitSpeed: 0.1, orbitOffset: 2.1, color: '#f59e0b' },
  { name: 'Windows Internals', category: 'blockchain', level: 0.85, orbitRadius: 5.5, orbitSpeed: 0.1, orbitOffset: 4.2, color: '#f59e0b' },

  // Infra, Data & DevOps
  { name: 'Docker Sandboxes', category: 'tools', level: 0.85, orbitRadius: 6.5, orbitSpeed: 0.08, orbitOffset: 0.4, color: '#10b981' },
  { name: 'PostgreSQL / Prisma', category: 'tools', level: 0.8, orbitRadius: 6.5, orbitSpeed: 0.08, orbitOffset: 1.9, color: '#10b981' },
  { name: 'Redis Streams', category: 'tools', level: 0.8, orbitRadius: 6.5, orbitSpeed: 0.08, orbitOffset: 3.4, color: '#10b981' },
  { name: 'WebSockets / Git', category: 'tools', level: 0.9, orbitRadius: 6.5, orbitSpeed: 0.08, orbitOffset: 4.9, color: '#10b981' },
];
