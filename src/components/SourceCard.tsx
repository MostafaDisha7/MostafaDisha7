import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { SourceItem } from '../schema';
import { COLORS, FONT_FAMILY } from '../theme';
import { RedFrame } from './RedFrame';

export interface SourceCardProps {
  /** List of archival and scientific references */
  sources: SourceItem[];
  /** Card heading (default: "المصادر والأرشيف") */
  heading?: string;
  /** Optional episode title shown above the heading */
  episodeTitle?: string;
  /** Render inside the shared RedFrame (default: true) */
  showRedFrame?: boolean;
}

export const SourceCard: React.FC<SourceCardProps> = ({
  sources,
  heading = 'المصادر والأرشيف',
  episodeTitle,
  showRedFrame = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  if (height > width) {
    throw new Error('SourceCard مخصص للحلقات الطويلة الأفقية (1920x1080) فقط وممنوع في الريلز.');
  }

  const headerOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      data-component="SourceCard"
      dir="rtl"
      style={{
        backgroundColor: COLORS.boardBg,
        fontFamily: FONT_FAMILY,
        color: COLORS.pureWhite,
        padding: '84px 110px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {showRedFrame ? <RedFrame inset={32} thickness={6} /> : null}

      <div style={{ opacity: headerOpacity, marginBottom: '36px' }}>
        {episodeTitle ? (
          <div
            style={{
              fontSize: '26px',
              fontWeight: 600,
              color: COLORS.mutedText,
              marginBottom: '8px',
            }}
          >
            {episodeTitle}
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              width: '10px',
              height: '52px',
              backgroundColor: COLORS.crimson,
            }}
          />
          <h2
            style={{
              margin: 0,
              fontSize: '54px',
              fontWeight: 900,
              color: COLORS.pureWhite,
              lineHeight: 1.2,
            }}
          >
            {heading}
          </h2>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: sources.length > 3 ? '1fr 1fr' : '1fr',
          gap: '22px 36px',
        }}
      >
        {sources.slice(0, 6).map((source, idx) => {
          const itemOpacity = interpolate(frame, [6 + idx * 4, 18 + idx * 4], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          const metaParts = [source.archive, source.year, source.reference].filter(Boolean);

          return (
            <div
              key={`${source.title}-${idx}`}
              style={{
                opacity: itemOpacity,
                backgroundColor: COLORS.cardSurface,
                borderRight: `6px solid ${COLORS.crimson}`,
                borderTop: `1px solid ${COLORS.cardBorder}`,
                borderLeft: `1px solid ${COLORS.cardBorder}`,
                borderBottom: `1px solid ${COLORS.cardBorder}`,
                padding: '20px 26px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '20px',
              }}
            >
              <span
                style={{
                  fontSize: '30px',
                  fontWeight: 900,
                  color: COLORS.crimson,
                  lineHeight: 1.3,
                  minWidth: '42px',
                }}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div
                  dir="auto"
                  style={{
                    fontSize: '30px',
                    fontWeight: 800,
                    color: COLORS.pureWhite,
                    lineHeight: 1.35,
                    textAlign: 'right',
                  }}
                >
                  {source.title}
                </div>
                {metaParts.length > 0 ? (
                  <div
                    dir="auto"
                    style={{
                      fontSize: '22px',
                      fontWeight: 600,
                      color: COLORS.mutedText,
                      lineHeight: 1.35,
                      textAlign: 'right',
                    }}
                  >
                    {metaParts.join(' — ')}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
