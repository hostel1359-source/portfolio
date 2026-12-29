'use client';

import { GITHUB_VH } from '@/lib/corridor-layout';

// GitHub activity is handled by the 3D DeskSetup component
export default function GitHubSection() {
  return (
    <section
      id="github"
      style={{ minHeight: `${GITHUB_VH}vh` }}
      className="relative w-full pointer-events-none"
    />
  );
}
