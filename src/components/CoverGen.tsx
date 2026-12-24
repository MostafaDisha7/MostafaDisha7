import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { CoverSize, FocalPoint } from '../schema';
import { COLORS, FONT_FAMILY } from '../theme';
import { RedFrame } from './RedFrame';

export type CoverGenProps = {
  /** Full-bleed background photograph path relative to `public/` or full URL */
  image: string;
  /** Strictly two large words designed to remain clearly readable down to 168px width */
  twoWords: string;
  /** Target cover format: '1280x720' (YouTube horizontal) or '1080x1920' (Reels/Shorts vertical) */
  variant: CoverSize;
  /** Subject focal point so faces/heads are never clipped (default: { x: 50, y: 25 }) */
  focalPoint?: FocalPoint;
  /** Highlight the second word in crimson red backing for maximum 168px contrast (default: true) */
  accentSecondWord?: boolean;
  /** Render inside the shared RedFrame (default: true) */
  showRedFrame?: boolean;
};

const resolveImageSrc = (src: string): string => {
  if (/^(https?:|data:|blob:)/.test(src)) {
    return src;
  }
  return staticFile(src.replace(/^\.?\//, ''));
};

export const CoverGen: React.FC<CoverGenProps> = ({
  image,
  twoWords,
  variant,
  focalPoint = { x: 50, y: 25 },
  accentSecondWord = true,
  showRedFrame = true,
}) => {
  const words = twoWords.trim().split(/\s+/).filter(Boolean);
  if (words.length !== 2) {
    throw new Error(
      `CoverGen يتطلب كلمتين بالضبط لضمان القراءة على مقاس 168 بكسل (المدخل الحالي: "${twoWords}" = ${words.length} كلمات).`
    );
  }

  const isLandscape = variant === '1280x720';
  // Scale font slightly only if one of the two words exceeds 8 Arabic letters,
  // keeping glyph height >= 20px even when the entire cover is shrunk to 168px wide!
  const longestWordLen = Math.max(words[0].length, words[1].length);
  const baseFontPx = isLandscape ? 164 : 182;
  const lengthScale = longestWordLen > 8 ? 8 / longestWordLen : 1;
  const fontSizePx = Math.round(baseFontPx * Math.max(0.76, lengthScale));

  return (
    <AbsoluteFill
      data-component="CoverGen"
      dir="rtl"
      style={{
        backgroundColor: COLORS.pureBlack,
        fontFamily: FONT_FAMILY,
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed background photograph */}
      <Img
        src={resolveImageSrc(image)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: `${focalPoint.x}% ${focalPoint.y}%`,
          display: 'block',
        }}
      />

      {/* Two huge high-contrast sharp blocks positioned for instant 168px legibility */}
      <div
        style={{
          position: 'absolute',
          ...(isLandscape
            ? {
                right: 68,
                bottom: 64,
                alignItems: 'flex-start',
              }
            : {
                left: 56,
                right: 56,
                bottom: 240,
                alignItems: 'center',
              }),
          display: 'flex',
          flexDirection: 'column',
          gap: isLandscape ? '14px' : '18px',
          zIndex: 15,
        }}
      >
        {/* Word 1 */}
        <div
          style={{
            backgroundColor: COLORS.pureBlack,
            borderRight: `14px solid ${COLORS.crimson}`,
            padding: isLandscape ? '6px 36px 20px 40px' : '8px 42px 24px 42px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: `${fontSizePx}px`,
              fontWeight: 900,
              lineHeight: 1.22,
              color: COLORS.pureWhite,
              whiteSpace: 'nowrap',
            }}
          >
            {words[0]}
          </span>
        </div>

        {/* Word 2 */}
        <div
          style={{
            backgroundColor: accentSecondWord ? COLORS.crimson : COLORS.pureBlack,
            borderRight: accentSecondWord
              ? `14px solid ${COLORS.pureBlack}`
              : `14px solid ${COLORS.crimson}`,
            padding: isLandscape ? '6px 36px 20px 40px' : '8px 42px 24px 42px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: `${fontSizePx}px`,
              fontWeight: 900,
              lineHeight: 1.22,
              color: COLORS.pureWhite,
              whiteSpace: 'nowrap',
            }}
          >
            {words[1]}
          </span>
        </div>
      </div>

      {showRedFrame ? (
        <RedFrame inset={isLandscape ? 22 : 28} thickness={isLandscape ? 6 : 8} />
      ) : null}
    </AbsoluteFill>
  );
};
