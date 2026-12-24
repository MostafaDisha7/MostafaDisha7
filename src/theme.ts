export const FONT_FAMILY = '"Cairo", "Noto Sans Arabic", sans-serif';

export const COLORS = {
  pureBlack: '#000000',
  pureWhite: '#FFFFFF',
  crimson: '#D32F2F',
  crimsonDark: '#8E1919',
  boardBg: '#0D0D0F',
  cardSurface: '#15161A',
  cardBorder: '#2A2C34',
  mutedText: '#A1A1AA',
  subtleText: '#71717A',
} as const;

export const CAPTION_BOTTOM_RATIO = 0.78;

/**
 * Computes exact CSS `bottom` distance (in integer pixels) so the bottom edge
 * of the solid black CaptionCard bar lands strictly at 78% of frame height.
 * - For 1080x1920 -> bottomEdgeY = 1498px (78.02%), cssBottom = 422px
 * - For 1920x1080 -> bottomEdgeY = 842px  (77.96%), cssBottom = 238px
 */
export const getCaptionBottomOffsetPx = (frameHeight: number): number => {
  const targetBottomY = Math.round(frameHeight * CAPTION_BOTTOM_RATIO);
  return frameHeight - targetBottomY;
};
