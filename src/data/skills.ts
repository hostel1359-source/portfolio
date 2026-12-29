export interface Skill {
  name: string;
  /** what its monolith is cut from, and the lettering on it */
  finish: string;
  text: string;
}

const DARK = '#17140f';
const LIGHT = '#fbf6ec';

/** Programming languages only, front step to back step. */
export const SKILL_ROWS: Skill[][] = [
  [
    { name: 'TypeScript', finish: 'steel#3b4754', text: LIGHT },
    { name: 'Python', finish: 'travertine', text: DARK },
    { name: 'JavaScript', finish: 'wood', text: LIGHT },
  ],
  [
    { name: 'Go', finish: 'concrete', text: DARK },
    { name: 'Rust', finish: 'corten', text: LIGHT },
  ],
  [{ name: 'Batch / PS', finish: 'steel#2b2d31', text: LIGHT }],
];

export const SKILLS: Skill[] = SKILL_ROWS.flat();
