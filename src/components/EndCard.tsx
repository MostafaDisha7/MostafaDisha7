import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_FAMILY } from '../theme';
import { RedFrame } from './RedFrame';

export interface EndCardProps {
  /** Title of the upcoming episode */
  nextEpisodeTitle: string;
  /** Short intriguing teaser line */
  teaser: string;
  /** Top label (default: "انتظروا الحلقة القادمة") */
  label?: string;
  /** Optional episode number shown in crimson red */
  nextEpisodeNumber?: number | string;
  /** Render inside the shared RedFrame (default: true) */
  showRedFrame?: boolean;
}

const wrapGuillemets = (title: string): string => {
  const trimmed = title.trim();
  if (trimmed.startsWith('«') && trimmed.endsWith('»')) {
    return trimmed;
  }
  return `«${trimmed}»`;
};

export const EndCard: React.FC<EndCardProps> = ({
  nextEpisodeTitle,
  teaser,
  label = 'انتظروا الحلقة القادمة',
  nextEpisodeNumber,
  showRedFrame = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isVertical = height >= width;

  const fadeMain = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeTeaser = interpolate(frame, [10, 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineScale = interpolate(frame, [6, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      data-component="EndCard"
      dir="rtl"
      style={{
        backgroundColor: COLORS.boardBg,
        fontFamily: FONT_FAMILY,
        color: COLORS.pureWhite,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isVertical ? '96px 72px' : '80px 160px',
        boxSizing: 'border-box',
        textAlign: 'center',
      }}
    >
      {showRedFrame ? <RedFrame inset={isVertical ? 28 : 32} thickness={6} /> : null}

      <div
        style={{
          opacity: fadeMain,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isVertical ? '22px' : '18px',
          maxWidth: isVertical ? '900px' : '1360px',
        }}
      >
        <div
          style={{
            fontSize: isVertical ? '38px' : '32px',
            fontWeight: 700,
            color: COLORS.mutedText,
            letterSpacing: '0.5px',
          }}
        >
          {label}
        </div>

        {nextEpisodeNumber !== undefined && nextEpisodeNumber !== '' ? (
          <div
            style={{
              fontSize: isVertical ? '84px' : '76px',
              fontWeight: 900,
              color: COLORS.crimson,
              lineHeight: 1.05,
            }}
          >
            {nextEpisodeNumber}
          </div>
        ) : null}

        <h2
          style={{
            margin: 0,
            fontSize: isVertical ? '66px' : '64px',
            fontWeight: 900,
            color: COLORS.pureWhite,
            lineHeight: 1.3,
          }}
        >
          {wrapGuillemets(nextEpisodeTitle)}
        </h2>

        <div
          style={{
            width: isVertical ? '160px' : '180px',
            height: '6px',
            backgroundColor: COLORS.crimson,
            transform: `scaleX(${lineScale.toFixed(3)})`,
            transformOrigin: 'center',
            margin: '8px 0',
          }}
        />

        <p
          style={{
            opacity: fadeTeaser,
            margin: 0,
            fontSize: isVertical ? '40px' : '36px',
            fontWeight: 600,
            color: COLORS.mutedText,
            lineHeight: 1.5,
            maxWidth: isVertical ? '840px' : '1120px',
          }}
        >
          {teaser}
        </p>
      </div>
    </AbsoluteFill>
  );
};
