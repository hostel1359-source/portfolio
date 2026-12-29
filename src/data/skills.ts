export interface Skill {
  name: string;
  /** block colour on the skills staircase, and the text on it */
  color: string;
  text: string;
}

const INK = '#1b1233';
const WHITE = '#ffffff';

/** Programming languages only, front step to back step. */
export const SKILL_ROWS: Skill[][] = [
  [
    { name: 'TypeScript', color: '#2b4ae0', text: WHITE },
    { name: 'Python', color: '#fbb02d', text: INK },
    { name: 'JavaScript', color: '#f0573f', text: WHITE },
  ],
  [
    { name: 'Go', color: '#0f9490', text: WHITE },
    { name: 'Rust', color: '#e8437a', text: WHITE },
  ],
  [{ name: 'Batch / PS', color: '#54206b', text: WHITE }],
];

export const SKILLS: Skill[] = SKILL_ROWS.flat();
