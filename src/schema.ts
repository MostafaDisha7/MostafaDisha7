import { z } from 'zod';

export const VideoSizeSchema = z.enum(['1080x1920', '1920x1080']);
export type VideoSize = z.infer<typeof VideoSizeSchema>;

export const CoverSizeSchema = z.enum(['1280x720', '1080x1920']);
export type CoverSize = z.infer<typeof CoverSizeSchema>;

export const KenBurnsPresetSchema = z.enum([
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'pan-up',
  'pan-down',
]);
export type KenBurnsPreset = z.infer<typeof KenBurnsPresetSchema>;

export const FocalPointSchema = z.object({
  /** Horizontal focal point percentage (0 = left, 50 = center, 100 = right) */
  x: z.number().min(0).max(100),
  /** Vertical focal point percentage (0 = top, 20-30 = portrait head-safe, 50 = center, 100 = bottom) */
  y: z.number().min(0).max(100),
});
export type FocalPoint = z.infer<typeof FocalPointSchema>;

export const ShotSchema = z.object({
  /** Path to image relative to `public/` (e.g. "assets/antikythera/01-fragment-a.jpg") */
  image: z.string().min(1),
  /** Duration of this shot in seconds */
  duration: z.number().positive(),
  /** Slow camera motion preset */
  motion: KenBurnsPresetSchema,
  /** Optional focal point to protect faces/heads from ever being cropped */
  focalPoint: FocalPointSchema.optional(),
  /** Optional zoom/pan intensity between 0.03 and 0.14 (default 0.08) */
  intensity: z.number().min(0.02).max(0.18).optional(),
});
export type ShotItem = z.infer<typeof ShotSchema>;

/**
 * Character-by-character reveal is strictly forbidden at both schema and component levels.
 */
export const CaptionRevealModeSchema = z.enum(['word-by-word', 'full-line']);
export type CaptionRevealMode = z.infer<typeof CaptionRevealModeSchema>;

export const CaptionItemSchema = z
  .object({
    /** Single-line Arabic caption text (no newlines allowed) */
    text: z
      .string()
      .min(1)
      .refine((val) => !val.includes('\n'), {
        message: 'CaptionCard accepts strictly one line at a time (no newline characters).',
      }),
    /** Start time in seconds */
    start: z.number().min(0),
    /** End time in seconds */
    end: z.number().positive(),
    /** Reveal mode: word-by-word (default) or full-line */
    mode: CaptionRevealModeSchema.default('word-by-word'),
  })
  .refine((item) => item.end > item.start, {
    message: 'Caption end time must be strictly greater than start time.',
  });
export type CaptionItem = z.infer<typeof CaptionItemSchema>;

export const SourceItemSchema = z.object({
  title: z.string().min(1),
  archive: z.string().optional(),
  year: z.string().optional(),
  reference: z.string().optional(),
});
export type SourceItem = z.infer<typeof SourceItemSchema>;

export const RedStringNodeSchema = z.object({
  id: z.string().min(1),
  image: z.string().min(1),
  label: z.string().min(1),
  /** Center X position as percentage of board width (12..88) */
  x: z.number().min(10).max(90),
  /** Center Y position as percentage of board height (15..85) */
  y: z.number().min(12).max(88),
  /** Optional card width in pixels */
  width: z.number().positive().optional(),
});
export type RedStringNode = z.infer<typeof RedStringNodeSchema>;

export const RedStringConnectionSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
});
export type RedStringConnection = z.infer<typeof RedStringConnectionSchema>;

export const EndCardDataSchema = z.object({
  duration: z.number().positive().default(4),
  label: z.string().default('انتظروا الحلقة القادمة'),
  nextEpisodeNumber: z.union([z.number(), z.string()]).optional(),
  nextEpisodeTitle: z.string().min(1),
  teaser: z.string().min(1),
});
export type EndCardData = z.infer<typeof EndCardDataSchema>;

export const CoverDataSchema = z.object({
  image: z.string().min(1),
  /** Strictly two large words readable down to 168px width */
  twoWords: z
    .string()
    .trim()
    .refine((val) => val.split(/\s+/).filter(Boolean).length === 2, {
      message: 'CoverGen requires strictly 2 words (كلمتين كبار).',
    }),
  focalPoint: FocalPointSchema.optional(),
  accentSecondWord: z.boolean().default(true),
});
export type CoverData = z.infer<typeof CoverDataSchema>;

export const VideoSpecSchema = z
  .object({
    title: z.string().min(1),
    topic: z.string().min(1).optional(),
    size: VideoSizeSchema,
    fps: z.number().int().min(24).max(60).default(30),
    shots: z.array(ShotSchema).min(1),
    captions: z.array(CaptionItemSchema),
    audio: z.string().min(1).nullable(),
    sources: z.array(SourceItemSchema).min(1),
    /** Optional long-form-only segments (strictly rejected on 1080x1920 reels) */
    redStringBoard: z
      .object({
        duration: z.number().positive(),
        heading: z.string().optional(),
        nodes: z.array(RedStringNodeSchema).min(2),
        connections: z.array(RedStringConnectionSchema).min(1),
      })
      .optional(),
    showSourceCard: z
      .object({
        duration: z.number().positive().default(4),
        heading: z.string().optional(),
      })
      .optional(),
    endCard: EndCardDataSchema.optional(),
    cover: CoverDataSchema.optional(),
  })
  .superRefine((spec, ctx) => {
    const isReel = spec.size === '1080x1920';
    const shotsDuration = spec.shots.reduce((acc, s) => acc + s.duration, 0);
    const boardDuration = spec.redStringBoard?.duration ?? 0;
    const sourceDuration = spec.showSourceCard?.duration ?? 0;
    const endDuration = spec.endCard?.duration ?? 0;
    const totalDuration = shotsDuration + boardDuration + sourceDuration + endDuration;

    if (isReel && totalDuration > 40) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `مدة الريل يجب أن تكون 40 ثانية أو أقل (المدة الحالية: ${totalDuration.toFixed(2)} ثانية).`,
        path: ['shots'],
      });
    }

    if (isReel && spec.showSourceCard) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'SourceCard مسموح للحلقات الطويلة (1920x1080) فقط وممنوع في الريلز.',
        path: ['showSourceCard'],
      });
    }

    if (isReel && spec.redStringBoard) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'RedStringBoard مسموح للحلقات الطويلة (1920x1080) فقط وممنوع في الريلز.',
        path: ['redStringBoard'],
      });
    }

    const seenImages = new Set<string>();
    const allShotImages = [
      ...spec.shots.map((s) => s.image.trim()),
      ...(spec.redStringBoard?.nodes.map((n) => n.image.trim()) ?? []),
    ];
    for (const img of allShotImages) {
      const normalized = img.replace(/^\.?\//, '');
      if (seenImages.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `مسار صورة متكرر في نفس الفيديو: "${img}"`,
          path: ['shots'],
        });
      }
      seenImages.add(normalized);
    }
  });

export type VideoSpec = z.infer<typeof VideoSpecSchema>;

export const parseDimensions = (size: VideoSize | CoverSize): { width: number; height: number } => {
  const [w, h] = size.split('x').map(Number);
  return { width: w, height: h };
};
