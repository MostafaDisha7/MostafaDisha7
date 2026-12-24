import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { CaptionRevealMode } from '../schema';
import { COLORS, FONT_FAMILY, getCaptionBottomOffsetPx } from '../theme';

export interface CaptionCardProps {
  /** Single-line caption text (newlines are prohibited) */
  text: string;
  /** Reveal mode: 'word-by-word' (default) or 'full-line'. Character-by-character is strictly banned. */
  mode?: CaptionRevealMode;
  /** Optional explicit progress [0..1]; defaults to sequence frame progress */
  progress?: number;
  /** Optional explicit bar height in pixels */
  barHeightPx?: number;
  /** Optional explicit font size in pixels */
  fontSizePx?: number;
}

export const CaptionCard: React.FC<CaptionCardProps> = ({
  text,
  mode = 'word-by-word',
  progress,
  barHeightPx,
  fontSizePx,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();

  const sanitizedLine = text.replace(/\s+/g, ' ').trim();
  if (!sanitizedLine) {
    return null;
  }

  const words = sanitizedLine.split(' ');
  const computedProgress =
    typeof progress === 'number'
      ? Math.min(1, Math.max(0, progress))
      : durationInFrames > 1
        ? Math.min(1, Math.max(0, frame / (durationInFrames - 1)))
        : 1;

  // Reveal words across the first 72% of the caption window so word 1 is visible at frame 0
  // and the full line holds cleanly for reading during the final 28%.
  let visibleWordsCount = words.length;
  if (mode === 'word-by-word' && words.length > 1) {
    const revealPortion = Math.min(1, computedProgress / 0.72);
    visibleWordsCount = Math.min(
      words.length,
      Math.max(1, Math.floor(revealPortion * words.length) + (revealPortion >= 1 ? 0 : 1))
    );
    // Ensure smooth monotonic progression from 1..words.length:
    visibleWordsCount = Math.min(
      words.length,
      Math.max(1, Math.ceil(((computedProgress + 0.001) / 0.72) * words.length))
    );
  }

  const visibleText = words.slice(0, visibleWordsCount).join(' ');

  const isVertical = height >= width;
  const resolvedBarHeight = barHeightPx ?? (isVertical ? 136 : 108);
  const baseFontSize = fontSizePx ?? (isVertical ? 60 : 50);

  // Auto-scale slightly only if a single line is unusually long so it never wraps or clips
  const maxComfortChars = isVertical ? 26 : 46;
  const charScale =
    sanitizedLine.length > maxComfortChars ? maxComfortChars / sanitizedLine.length : 1;
  const resolvedFontSize = Math.max(36, Math.round(baseFontSize * Math.max(0.72, charScale)));

  // Bottom of the bar sits strictly at 78% of frame height (measured in exact pixels)
  const bottomOffsetPx = getCaptionBottomOffsetPx(height);

  return (
    <div
      data-component="CaptionCard"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: `${bottomOffsetPx}px`,
        width: '100%',
        height: `${resolvedBarHeight}px`,
        backgroundColor: COLORS.pureBlack,
        backgroundImage: 'none',
        borderRadius: 0,
        boxShadow: 'none',
        border: 'none',
        margin: 0,
        padding: '0 40px',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        zIndex: 30,
      }}
    >
      <span
        dir="rtl"
        style={{
          fontFamily: FONT_FAMILY,
          fontWeight: 800,
          fontSize: `${resolvedFontSize}px`,
          lineHeight: 1.2,
          color: COLORS.pureWhite,
          whiteSpace: 'nowrap',
          textAlign: 'center',
          textShadow: 'none',
          filter: 'none',
          letterSpacing: 0,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          display: 'block',
        }}
      >
        {visibleText}
      </span>
    </div>
  );
};
