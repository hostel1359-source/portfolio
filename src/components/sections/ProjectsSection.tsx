'use client';

import { PROJECTS_VH } from '@/lib/corridor-layout';

// Projects are now handled by 3D ProjectDoor components + auto side panels
export default function ProjectsSection() {
  return (
    <section
      id="projects"
      style={{ minHeight: `${PROJECTS_VH}vh` }}
      className="relative w-full pointer-events-none"
    />
  );
}
