import React from 'react';
import { AbsoluteFill } from 'remotion';
import { COLORS } from '../theme';

export interface RedFrameProps {
  /** Distance in pixels from the outer edges of the frame (default: 28) */
  inset?: number;
  /** Border line thickness in pixels (default: 6) */
  thickness?: number;
  /** Frame color (default: investigative crimson #D32F2F) */
  color?: string;
  /** Show thicker sharp corner brackets for documentary emphasis (default: true) */
  accentCorners?: boolean;
  /** CSS z-index (default: 20) */
  zIndex?: number;
  /** Optional content rendered inside the frame */
  children?: React.ReactNode;
}

export const RedFrame: React.FC<RedFrameProps> = ({
  inset = 28,
  thickness = 6,
  color = COLORS.crimson,
  accentCorners = true,
  zIndex = 20,
  children,
}) => {
  const cornerLen = Math.max(28, thickness * 6);
  const cornerThick = thickness + 4;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex }}>
      {children ? (
        <AbsoluteFill style={{ pointerEvents: 'auto' }}>{children}</AbsoluteFill>
      ) : null}
      <div
        style={{
          position: 'absolute',
          top: inset,
          right: inset,
          bottom: inset,
          left: inset,
          border: `${thickness}px solid ${color}`,
          borderRadius: 0,
          boxSizing: 'border-box',
        }}
      >
        {accentCorners ? (
          <>
            {/* Top-Right */}
            <div
              style={{
                position: 'absolute',
                top: -thickness,
                right: -thickness,
                width: cornerLen,
                height: cornerLen,
                borderTop: `${cornerThick}px solid ${color}`,
                borderRight: `${cornerThick}px solid ${color}`,
                boxSizing: 'border-box',
              }}
            />
            {/* Top-Left */}
            <div
              style={{
                position: 'absolute',
                top: -thickness,
                left: -thickness,
                width: cornerLen,
                height: cornerLen,
                borderTop: `${cornerThick}px solid ${color}`,
                borderLeft: `${cornerThick}px solid ${color}`,
                boxSizing: 'border-box',
              }}
            />
            {/* Bottom-Right */}
            <div
              style={{
                position: 'absolute',
                bottom: -thickness,
                right: -thickness,
                width: cornerLen,
                height: cornerLen,
                borderBottom: `${cornerThick}px solid ${color}`,
                borderRight: `${cornerThick}px solid ${color}`,
                boxSizing: 'border-box',
              }}
            />
            {/* Bottom-Left */}
            <div
              style={{
                position: 'absolute',
                bottom: -thickness,
                left: -thickness,
                width: cornerLen,
                height: cornerLen,
                borderBottom: `${cornerThick}px solid ${color}`,
                borderLeft: `${cornerThick}px solid ${color}`,
                boxSizing: 'border-box',
              }}
            />
          </>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
