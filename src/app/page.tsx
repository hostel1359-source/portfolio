'use client';

import { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react';
import { SmoothScrollProvider } from '@/components/providers/SmoothScrollProvider';
import { useScrollProgressController } from '@/hooks/useScrollProgress';
import { useMouseParallax } from '@/hooks/useMouseParallax';
import { useWebGLSupport } from '@/hooks/useWebGLSupport';
import { useDeviceTier } from '@/hooks/useDeviceTier';
import LoadingScreen from '@/components/ui/LoadingScreen';
import CustomCursor from '@/components/ui/CustomCursor';
import FloatingDock from '@/components/ui/FloatingDock';
import RepoArchiveDialog from '@/components/ui/RepoArchiveDialog';
import WebGLFallback from '@/components/ui/WebGLFallback';
import ProjectSidePanel from '@/components/ui/ProjectSidePanel';
import HeroSection from '@/components/sections/HeroSection';
import AboutSection from '@/components/sections/AboutSection';
import ProjectsSection from '@/components/sections/ProjectsSection';
import SkillsSection from '@/components/sections/SkillsSection';
import GitHubSection from '@/components/sections/GitHubSection';
import ContactSection from '@/components/sections/ContactSection';
import FlightPath from '@/components/ui/FlightPath';
import RoomHud from '@/components/ui/RoomHud';

const Scene = lazy(() => import('@/components/3d/Scene'));

function PortfolioContent() {
  const { progressRef, activeSectionIndex, subscribe } = useScrollProgressController();
  const mouseRef = useMouseParallax();
  const { supported: webglSupported } = useWebGLSupport();
  const deviceTier = useDeviceTier();
  const [isLoaded, setIsLoaded] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveProjectId, setArchiveProjectId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleLoadComplete = useCallback(() => {
    setIsLoaded(true);
  }, []);

  const openArchive = useCallback((projectId: string | null = null) => {
    setArchiveProjectId(projectId);
    setArchiveOpen(true);
  }, []);

  useEffect(() => {
    const handler = () => openArchive(null);
    window.addEventListener('openRepoArchive', handler);
    return () => window.removeEventListener('openRepoArchive', handler);
  }, [openArchive]);

  if (!webglSupported) {
    return <WebGLFallback />;
  }

  return (
    <>
      {!isLoaded && <LoadingScreen onComplete={handleLoadComplete} />}
      <CustomCursor />
      <div className="vintage-lens" aria-hidden="true" />
      <div className="grain-overlay" aria-hidden="true" />
      <FlightPath subscribe={subscribe} />

      <div ref={containerRef} className="relative min-h-screen">
        <div className="canvas-container" aria-hidden="true">
          <Suspense fallback={null}>
            <Scene
              scrollRef={progressRef}
              mouseRef={mouseRef}
              performanceTier={deviceTier}
            />
          </Suspense>
        </div>

        <main className="relative z-10 pointer-events-none">
          <HeroSection isLoaded={isLoaded} onOpenArchive={() => openArchive(null)} />
          <AboutSection />
          <ProjectsSection />
          <SkillsSection />
          <GitHubSection />
          <ContactSection />
        </main>
      </div>

      <ProjectSidePanel subscribe={subscribe} onOpenArchive={openArchive} />
      <RoomHud />

      <FloatingDock activeSectionIndex={activeSectionIndex} onOpenArchive={() => openArchive(null)} />

      <RepoArchiveDialog
        open={archiveOpen}
        initialProjectId={archiveProjectId}
        onClose={() => setArchiveOpen(false)}
      />
    </>
  );
}

export default function HomePage() {
  return (
    <SmoothScrollProvider>
      <PortfolioContent />
    </SmoothScrollProvider>
  );
}
