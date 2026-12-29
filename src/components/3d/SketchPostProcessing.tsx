'use client';

import React from 'react';
import { EffectComposer, Bloom, Noise, Vignette, Sepia, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { PerformanceTier } from '@/lib/constants';

/**
 * Vintage film stack. Sepia, Noise, Vignette and ToneMapping are merged by
 * postprocessing into a single fullscreen EffectPass, so the sepia tone costs
 * almost nothing on top of the existing grain + vignette.
 */
export default function SketchPostProcessing({ tier = 'high' }: { tier?: PerformanceTier }) {
  if (tier === 'low') {
    return (
      <EffectComposer enableNormalPass={false} multisampling={0}>
        <Sepia intensity={0.28} />
        <Noise opacity={0.035} />
        <Vignette eskil={false} offset={0.22} darkness={0.5} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer enableNormalPass={false} multisampling={0}>
      {/* Soft dreamy lens halation — blurred at half resolution (it is a blur anyway) */}
      <Bloom luminanceThreshold={0.9} mipmapBlur levels={3} intensity={0.32} radius={0.66} resolutionScale={0.5} />

      {/* Aged-print toning: pulls every hue toward warm sepia */}
      <Sepia intensity={0.28} />

      {/* Film grain (kept light so walls read clean, not dirty) */}
      <Noise opacity={0.035} />

      {/* Burnt-edge vignette */}
      <Vignette eskil={false} offset={0.2} darkness={0.52} />

      {/* Filmic curve */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
