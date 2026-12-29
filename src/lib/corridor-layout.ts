import { CORRIDOR_PROJECTS, type Project } from '@/data/projects';
import { SECTION_IDS, type SectionId } from '@/lib/constants';

export const DOOR_START_Z = -40;
export const DOOR_SPACING = 10;

/** Entrance sequence: statue (z=0) → walk → Welcome door → closed notebook that opens as you near it. */
export const WELCOME_DOOR_Z = -7;
export const NOTEBOOK_Z = -15;
export const NOTEBOOK_VIEW_DIST = 5.4;

export const HERO_VH = 100;
export const ABOUT_VH = 200;
export const PROJECTS_VH = 500;
export const SKILLS_VH = 200;
export const GITHUB_VH = 120;
export const CONTACT_VH = 100;

export const TOTAL_VH = HERO_VH + ABOUT_VH + PROJECTS_VH + SKILLS_VH + GITHUB_VH + CONTACT_VH;
export const SCROLLABLE_VH = TOTAL_VH - 100;

export const HERO_START = 0;
export const ABOUT_START = HERO_VH / SCROLLABLE_VH;
export const PROJECTS_START = (HERO_VH + ABOUT_VH) / SCROLLABLE_VH;
export const SKILLS_START = (HERO_VH + ABOUT_VH + PROJECTS_VH) / SCROLLABLE_VH;
export const GITHUB_START = (HERO_VH + ABOUT_VH + PROJECTS_VH + SKILLS_VH) / SCROLLABLE_VH;
export const CONTACT_START = (TOTAL_VH - CONTACT_VH) / SCROLLABLE_VH;

export const LAST_DOOR_Z =
  CORRIDOR_PROJECTS.length > 0
    ? DOOR_START_Z - (CORRIDOR_PROJECTS.length - 1) * DOOR_SPACING
    : DOOR_START_Z;

export const SKILLS_LABEL_Z = LAST_DOOR_Z - 8;
export const SKILLS_Z = -90;
export const TERMINAL_LABEL_Z = -110;
export const GITHUB_DESK_Z = -120;
export const PAINTING_MONA_Z = -128;
export const PAINTING_BUST_Z = -134;
export const LETS_BUILD_DOOR_Z = -140;
export const CONTACT_WALL_Z = -155;

export const CORRIDOR_START_Z = 10;
export const CORRIDOR_END_Z = -170;
export const CORRIDOR_LENGTH = CORRIDOR_START_Z - CORRIDOR_END_Z;
export const CORRIDOR_CENTER_Z = CORRIDOR_START_Z - CORRIDOR_LENGTH / 2;

export interface DoorLayoutItem {
  project: Project;
  index: number;
  x: number;
  z: number;
  side: 'left' | 'right';
  rotationY: number;
  sliceStart: number;
  center: number;
  panelStart: number;
  panelEnd: number;
  washStart: number;
  washPeak: number;
  washEnd: number;
}

const projectSpan = SKILLS_START - PROJECTS_START;
const perProject = CORRIDOR_PROJECTS.length > 0 ? projectSpan / CORRIDOR_PROJECTS.length : projectSpan;

export const DOOR_LAYOUT: DoorLayoutItem[] = CORRIDOR_PROJECTS.map((project, index) => {
  const isLeft = index % 2 === 0;
  const z = DOOR_START_Z - index * DOOR_SPACING;
  const sliceStart = PROJECTS_START + index * perProject;
  const center = sliceStart + perProject * 0.5;

  return {
    project,
    index,
    x: isLeft ? -3.9 : 3.9,
    z,
    side: isLeft ? 'left' : 'right',
    rotationY: isLeft ? Math.PI / 2 : -Math.PI / 2,
    sliceStart,
    center,
    panelStart: center - perProject * 0.36,
    panelEnd: center + perProject * 0.36,
    washStart: center - perProject * 0.44,
    washPeak: center,
    washEnd: center + perProject * 0.44,
  };
});

export function getActiveSectionIndex(progress: number): number {
  if (progress < ABOUT_START - 0.005) return 0;
  if (progress < PROJECTS_START - 0.005) return 1;
  if (progress < SKILLS_START - 0.005) return 2;
  if (progress < GITHUB_START - 0.005) return 3;
  if (progress < 0.96) return 4;
  return 5;
}

export function getActiveSection(progress: number): SectionId {
  return SECTION_IDS[getActiveSectionIndex(progress)];
}
