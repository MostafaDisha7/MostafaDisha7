import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { FocalPoint, KenBurnsPreset } from '../schema';
import { COLORS } from '../theme';

export interface KenBurnsProps {
  /** Image path relative to `public/` or full URL */
  src: string;
  /** Slow camera motion preset */
  motion: KenBurnsPreset;
  /** Focal point percentages { x: 0..100, y: 0..100 } to keep faces and heads safely framed */
  focalPoint?: FocalPoint;
  /** Motion amplitude (default: 0.08 -> 8% slow zoom or pan) */
  intensity?: number;
}

const resolveImageSrc = (src: string): string => {
  if (/^(https?:|data:|blob:)/.test(src)) {
    return src;
  }
  return staticFile(src.replace(/^\.?\//, ''));
};

export const KenBurns: React.FC<KenBurnsProps> = ({
  src,
  motion,
  focalPoint = { x: 50, y: 28 },
  intensity = 0.08,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    easing: Easing.inOut(Easing.sin),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const clampedIntensity = Math.min(0.18, Math.max(0.03, intensity));
  let scale = 1.04;
  let translateX = 0;
  let translateY = 0;
  let originX = focalPoint.x;
  let originY = focalPoint.y;

  if (motion === 'zoom-in') {
    scale = interpolate(progress, [0, 1], [1.02, 1.02 + clampedIntensity]);
  } else if (motion === 'zoom-out') {
    scale = interpolate(progress, [0, 1], [1.02 + clampedIntensity, 1.02]);
  } else {
    // For pan motions, use center transformOrigin and mathematically sufficient overscan
    // so (scale - 1) / 2 * 100% strictly exceeds maxShiftPct on every edge -> zero black bars ever.
    originX = 50;
    originY = 50;
    const maxShiftPct = clampedIntensity * 42; // e.g. 0.08 * 42 = 3.36% shift each way
    scale = 1 + (2 * maxShiftPct) / 100 + 0.04; // +4% extra safety bleed margin

    if (motion === 'pan-left') {
      translateX = interpolate(progress, [0, 1], [maxShiftPct, -maxShiftPct]);
    } else if (motion === 'pan-right') {
      translateX = interpolate(progress, [0, 1], [-maxShiftPct, maxShiftPct]);
    } else if (motion === 'pan-up') {
      // If focalPoint.y is near the top (portrait head-safe), prevent upward image drift that clips top headroom
      const startY = focalPoint.y <= 35 ? maxShiftPct * 0.85 : maxShiftPct;
      const endY = focalPoint.y <= 35 ? 0 : -maxShiftPct;
      translateY = interpolate(progress, [0, 1], [startY, endY]);
    } else if (motion === 'pan-down') {
      const startY = focalPoint.y <= 35 ? 0 : -maxShiftPct;
      const endY = maxShiftPct;
      translateY = interpolate(progress, [0, 1], [startY, endY]);
    }
  }

  return (
    <AbsoluteFill
      data-component="KenBurns"
      style={{
        overflow: 'hidden',
        backgroundColor: COLORS.pureBlack,
      }}
    >
      <Img
        src={resolveImageSrc(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: `${focalPoint.x}% ${focalPoint.y}%`,
          transformOrigin: `${originX}% ${originY}%`,
          transform: `translate3d(${translateX.toFixed(3)}%, ${translateY.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`,
          display: 'block',
        }}
      />
    </AbsoluteFill>
  );
};
