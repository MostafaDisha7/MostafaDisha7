import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { RedStringConnection, RedStringNode } from '../schema';
import { COLORS, FONT_FAMILY } from '../theme';
import { RedFrame } from './RedFrame';

export interface RedStringBoardProps {
  /** Evidence cards pinned onto the investigative board */
  nodes: RedStringNode[];
  /** Pairs of node IDs connected by red strings */
  connections: RedStringConnection[];
  /** Optional board title shown at top-right */
  heading?: string;
  /** Render inside the shared RedFrame (default: true) */
  showRedFrame?: boolean;
}

const resolveImageSrc = (src: string): string => {
  if (/^(https?:|data:|blob:)/.test(src)) {
    return src;
  }
  return staticFile(src.replace(/^\.?\//, ''));
};

export const RedStringBoard: React.FC<RedStringBoardProps> = ({
  nodes,
  connections,
  heading,
  showRedFrame = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();

  if (height > width) {
    throw new Error('RedStringBoard مخصص للحلقات الطويلة الأفقية (1920x1080) فقط وممنوع في الريلز.');
  }

  const nodeMap = new Map<string, RedStringNode>();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  // Compute exact pin coordinates (top-center of each evidence card) in pixels
  const getPinCoords = (node: RedStringNode) => {
    const cardW = node.width ?? 340;
    const cardH = Math.round(cardW * 0.72) + 64;
    const centerX = (node.x / 100) * width;
    const centerY = (node.y / 100) * height;
    return {
      cardW,
      cardH,
      left: Math.round(centerX - cardW / 2),
      top: Math.round(centerY - cardH / 2),
      pinX: Math.round(centerX),
      pinY: Math.round(centerY - cardH / 2 + 10),
    };
  };

  const drawWindow = Math.max(20, Math.floor(durationInFrames * 0.55));

  return (
    <AbsoluteFill
      data-component="RedStringBoard"
      dir="rtl"
      style={{
        backgroundColor: COLORS.boardBg,
        fontFamily: FONT_FAMILY,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural grid lines (sharp solid lines, no gradients) */}
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.14 }}
      >
        {Array.from({ length: Math.floor(width / 120) }).map((_, i) => (
          <line
            key={`v-${i}`}
            x1={(i + 1) * 120}
            y1={0}
            x2={(i + 1) * 120}
            y2={height}
            stroke={COLORS.cardBorder}
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: Math.floor(height / 120) }).map((_, i) => (
          <line
            key={`h-${i}`}
            x1={0}
            y1={(i + 1) * 120}
            x2={width}
            y2={(i + 1) * 120}
            stroke={COLORS.cardBorder}
            strokeWidth={1}
          />
        ))}
      </svg>

      {heading ? (
        <div
          style={{
            position: 'absolute',
            top: 60,
            right: 76,
            backgroundColor: COLORS.pureBlack,
            borderRight: `8px solid ${COLORS.crimson}`,
            padding: '10px 24px',
            zIndex: 15,
          }}
        >
          <span
            style={{
              fontSize: '36px',
              fontWeight: 900,
              color: COLORS.pureWhite,
            }}
          >
            {heading}
          </span>
        </div>
      ) : null}

      {/* Evidence Cards */}
      {nodes.map((node, idx) => {
        const geom = getPinCoords(node);
        const appear = interpolate(frame, [idx * 4, idx * 4 + 10], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const imgH = geom.cardH - 64;

        return (
          <div
            key={node.id}
            style={{
              position: 'absolute',
              left: geom.left,
              top: geom.top,
              width: geom.cardW,
              height: geom.cardH,
              backgroundColor: COLORS.cardSurface,
              border: `3px solid ${COLORS.pureWhite}`,
              boxSizing: 'border-box',
              opacity: appear,
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ width: '100%', height: imgH, overflow: 'hidden' }}>
              <Img
                src={resolveImageSrc(node.image)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            </div>
            <div
              style={{
                height: 64,
                backgroundColor: COLORS.pureBlack,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 14px',
                borderTop: `2px solid ${COLORS.crimson}`,
              }}
            >
              <span
                style={{
                  fontSize: '24px',
                  fontWeight: 800,
                  color: COLORS.pureWhite,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {node.label}
              </span>
            </div>
          </div>
        );
      })}

      {/* Red Strings & Push-Pins Layer */}
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 14 }}
      >
        {connections.map((conn, idx) => {
          const fromNode = nodeMap.get(conn.from);
          const toNode = nodeMap.get(conn.to);
          if (!fromNode || !toNode) {
            return null;
          }
          const p1 = getPinCoords(fromNode);
          const p2 = getPinCoords(toNode);
          const len = Math.hypot(p2.pinX - p1.pinX, p2.pinY - p1.pinY);

          const segStart = Math.floor((idx / Math.max(1, connections.length)) * drawWindow);
          const segEnd = segStart + Math.max(12, Math.floor(drawWindow / connections.length));
          const progress = interpolate(frame, [segStart, segEnd], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          return (
            <line
              key={`${conn.from}-${conn.to}-${idx}`}
              x1={p1.pinX}
              y1={p1.pinY}
              x2={p2.pinX}
              y2={p2.pinY}
              stroke={COLORS.crimson}
              strokeWidth={5}
              strokeDasharray={len}
              strokeDashoffset={len * (1 - progress)}
            />
          );
        })}

        {nodes.map((node) => {
          const p = getPinCoords(node);
          return (
            <g key={`pin-${node.id}`}>
              <circle cx={p.pinX} cy={p.pinY} r={11} fill={COLORS.crimson} />
              <circle cx={p.pinX} cy={p.pinY} r={4} fill={COLORS.pureWhite} />
            </g>
          );
        })}
      </svg>

      {showRedFrame ? <RedFrame inset={28} thickness={6} /> : null}
    </AbsoluteFill>
  );
};
