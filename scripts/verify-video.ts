import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { parseDimensions, VideoSpec, VideoSpecSchema } from '../src/schema';

export interface VerificationResult {
  passed: boolean;
  checks: Array<{
    name: string;
    passed: boolean;
    details: string;
  }>;
  contactSheetPath: string;
}

interface FfprobeOutput {
  streams: Array<{
    codec_type: string;
    codec_name?: string;
    width?: number;
    height?: number;
    duration?: string;
  }>;
  format: {
    duration?: string;
  };
}

const FORBIDDEN_BADGE_PATTERNS = [
  /\bAI\s*Generated\b/i,
  /\bMade\s*with\s*AI\b/i,
  /بادج\s*مصدر/,
  /\bSource:\s*/i,
  /المصدر:\s*/,
];

const sha256File = (filePath: string): string => {
  const buf = fs.readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex');
};

const computeStripStats = (
  data: Buffer,
  width: number,
  channels: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  excludeYRange?: [number, number]
): { mean: number; stdDev: number; maxVal: number } => {
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  let maxVal = 0;

  for (let y = y0; y <= y1; y++) {
    if (excludeYRange && y >= excludeYRange[0] && y <= excludeYRange[1]) {
      continue;
    }
    for (let x = x0; x <= x1; x++) {
      const idx = (y * width + x) * channels;
      const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      sum += lum;
      sumSq += lum * lum;
      if (lum > maxVal) {
        maxVal = lum;
      }
      count++;
    }
  }

  if (count === 0) {
    return { mean: 0, stdDev: 0, maxVal: 0 };
  }
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  return { mean, stdDev: Math.sqrt(variance), maxVal };
};

/**
 * Measures the exact pixel row of the bottom edge of CaptionCard in a rendered frame.
 * Looks for the full-width solid pure-black (#000000) caption band in the lower half of the frame.
 */
const detectCaptionBarBounds = (
  data: Buffer,
  width: number,
  height: number,
  channels: number
): { topPx: number; bottomPx: number } | null => {
  const searchStart = Math.floor(height * 0.55);
  const searchEnd = Math.floor(height * 0.9);
  const marginCols = 28;

  const isCaptionBarRow = (y: number): boolean => {
    // 1. Outer horizontal padding margins on both left and right must be solid black
    // (allowing <= 18 for H.264 YUV420 2x2 chroma subsampling on the 1px boundary row)
    for (let x = 0; x < marginCols; x++) {
      const leftIdx = (y * width + x) * channels;
      const rightIdx = (y * width + (width - 1 - x)) * channels;
      const leftLuma =
        0.299 * data[leftIdx] + 0.587 * data[leftIdx + 1] + 0.114 * data[leftIdx + 2];
      const rightLuma =
        0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
      if (leftLuma > 16 || rightLuma > 16) {
        return false;
      }
    }

    // 2. Across the full width, pixels are either solid black background or white Arabic glyph strokes
    // (connected Arabic baselines can span ~55% of row width, leaving >= 25% pure black background).
    let blackPixels = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (luma <= 16) {
        blackPixels++;
      }
    }
    return blackPixels / width >= 0.22;
  };

  const isPureBlackFullRow = (y: number): boolean => {
    let darkCount = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (luma <= 16) {
        darkCount++;
      }
    }
    return darkCount / width >= 0.985;
  };

  // Find longest valid bar run in [searchStart, searchEnd]
  let bestRun: { start: number; end: number } | null = null;
  let runStart = -1;

  for (let y = searchStart; y <= searchEnd; y++) {
    if (isCaptionBarRow(y)) {
      if (runStart === -1) {
        runStart = y;
      }
    } else if (runStart !== -1) {
      const runEnd = y - 1;
      if (runEnd - runStart + 1 >= 70) {
        if (!bestRun || runEnd - runStart > bestRun.end - bestRun.start) {
          bestRun = { start: runStart, end: runEnd };
        }
      }
      runStart = -1;
    }
  }
  if (runStart !== -1 && searchEnd - runStart + 1 >= 70) {
    if (!bestRun || searchEnd - runStart > bestRun.end - bestRun.start) {
      bestRun = { start: runStart, end: searchEnd };
    }
  }

  if (!bestRun) {
    return null;
  }

  // Refine bottom edge: if a monochrome dark photo lies below, tighten bottom to pure-black padding boundary
  let refinedEnd = bestRun.end;
  while (refinedEnd > bestRun.start + 70 && !isPureBlackFullRow(refinedEnd)) {
    refinedEnd--;
  }

  // bottomPx is 1-based pixel distance from top of frame (if rows 1362..1497 are bar, bottom edge is 1498px)
  return {
    topPx: bestRun.start,
    bottomPx: refinedEnd + 1,
  };
};

export const generateContactSheet = async (
  framePaths: string[],
  outputSheetPath: string,
  videoWidth: number,
  videoHeight: number
): Promise<void> => {
  const isVertical = videoHeight >= videoWidth;
  const cols = isVertical ? 8 : 4;
  const rows = Math.max(1, Math.ceil(framePaths.length / cols));
  const tileW = isVertical ? 240 : 420;
  const tileH = Math.round((tileW * videoHeight) / videoWidth);
  const labelH = 30;
  const pad = 12;

  const sheetW = cols * (tileW + pad) + pad;
  const sheetH = rows * (tileH + labelH + pad) + pad;

  const composites: sharp.OverlayOptions[] = [];

  for (let i = 0; i < framePaths.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const left = pad + col * (tileW + pad);
    const top = pad + row * (tileH + labelH + pad);

    const resizedFrame = await sharp(framePaths[i])
      .resize(tileW, tileH, { fit: 'fill' })
      .png()
      .toBuffer();

    const labelSvg = Buffer.from(
      `<svg width="${tileW}" height="${labelH}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${tileW}" height="${labelH}" fill="#18181B"/>
        <text x="${tileW / 2}" y="20" fill="#F4F4F5" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold" text-anchor="middle">t = ${String(i).padStart(2, '0')}s</text>
      </svg>`
    );

    composites.push({ input: labelSvg, left, top });
    composites.push({ input: resizedFrame, left, top: top + labelH });
  }

  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 3,
      background: { r: 9, g: 9, b: 11 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outputSheetPath);
};

export const verifyRenderedVideo = async (params: {
  repoRoot: string;
  specPath: string;
  mp4Path: string;
  contactSheetPath: string;
}): Promise<VerificationResult> => {
  const { repoRoot, specPath, mp4Path, contactSheetPath } = params;
  const checks: VerificationResult['checks'] = [];

  const rawJson = JSON.parse(fs.readFileSync(specPath, 'utf-8'));
  const parsedResult = VideoSpecSchema.safeParse(rawJson);
  if (!parsedResult.success) {
    return {
      passed: false,
      contactSheetPath,
      checks: [
        {
          name: 'صحة ملف البيانات (JSON Schema)',
          passed: false,
          details: parsedResult.error.issues.map((i) => i.message).join(' | '),
        },
      ],
    };
  }
  const spec: VideoSpec = parsedResult.data;
  const expectedDims = parseDimensions(spec.size);

  // 1. Probe MP4 container & streams via ffprobe
  const ffprobeRaw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', mp4Path],
    { encoding: 'utf-8' }
  );
  const probe: FfprobeOutput = JSON.parse(ffprobeRaw);
  const videoStream = probe.streams.find((s) => s.codec_type === 'video');
  const audioStreams = probe.streams.filter((s) => s.codec_type === 'audio');
  const durationSec = Number(videoStream?.duration ?? probe.format.duration ?? 0);

  // Check 1: Dimensions match
  const dimsMatch =
    videoStream?.width === expectedDims.width && videoStream?.height === expectedDims.height;
  checks.push({
    name: 'المقاس مطابق',
    passed: dimsMatch,
    details: `المتوقع ${expectedDims.width}x${expectedDims.height} — الفعلي ${videoStream?.width ?? 0}x${videoStream?.height ?? 0}`,
  });

  // Check 2: Reel duration <= 40s
  const isReel = spec.size === '1080x1920';
  const durationOk = !isReel || (durationSec > 0 && durationSec <= 40.05);
  checks.push({
    name: 'مدة الريل 40 ثانية أو أقل',
    passed: durationOk,
    details: isReel
      ? `مدة الريل الفعلية: ${durationSec.toFixed(2)} ثانية (الحد الأقصى 40.00 ثانية)`
      : `حلقة طويلة أفقية (${durationSec.toFixed(2)} ثانية)`,
  });

  // Check 3: Unique image paths AND unique SHA-256 content hashes
  const pathSet = new Set<string>();
  const hashMap = new Map<string, string>();
  const duplicateErrors: string[] = [];
  const allShotImages = [
    ...spec.shots.map((s) => s.image),
    ...(spec.redStringBoard?.nodes.map((n) => n.image) ?? []),
  ];

  for (const relImg of allShotImages) {
    const cleanRel = relImg.replace(/^\.?\//, '');
    if (pathSet.has(cleanRel)) {
      duplicateErrors.push(`مسار مكرر: ${cleanRel}`);
    }
    pathSet.add(cleanRel);

    const absImg = path.join(repoRoot, 'public', cleanRel);
    if (!fs.existsSync(absImg)) {
      duplicateErrors.push(`ملف غير موجود: ${absImg}`);
    } else {
      const digest = sha256File(absImg);
      const prev = hashMap.get(digest);
      if (prev && prev !== cleanRel) {
        duplicateErrors.push(`نفس الصورة مكررة باسمين مختلفين: ${prev} و ${cleanRel}`);
      }
      hashMap.set(digest, cleanRel);
    }
  }
  checks.push({
    name: 'مفيش مسار صورة متكرر في نفس الفيديو',
    passed: duplicateErrors.length === 0,
    details:
      duplicateErrors.length === 0
        ? `تم فحص ${allShotImages.length} صور مختلفة (المسارات وبصمة SHA-256 فريدة 100%)`
        : duplicateErrors.join(' | '),
  });

  // Check 4: Silent video has zero audio streams
  const audioOk = spec.audio === null ? audioStreams.length === 0 : audioStreams.length === 1;
  checks.push({
    name: 'فحص مسار الصوت (الفيديو الصامت بدون مسار صوت أصلاً)',
    passed: audioOk,
    details:
      spec.audio === null
        ? `عدد مسارات الصوت في الحاوية: ${audioStreams.length} (المطلوب: 0)`
        : `عدد مسارات الصوت في الحاوية: ${audioStreams.length} (المطلوب: 1)`,
  });

  // Check 5: No source badge or AI badge on screen
  const badgeViolations: string[] = [];
  for (const cap of spec.captions) {
    for (const pat of FORBIDDEN_BADGE_PATTERNS) {
      if (pat.test(cap.text)) {
        badgeViolations.push(`نص غير مسموح في الكابشن: "${cap.text}"`);
      }
    }
  }
  const compositionCode = fs.readFileSync(
    path.join(repoRoot, 'src', 'VideoComposition.tsx'),
    'utf-8'
  );
  if (/sourceBadge|aiBadge|watermark/i.test(compositionCode)) {
    badgeViolations.push('تم رصد كود بادج مصدر أو علامة مائية في VideoComposition.tsx');
  }
  if (isReel && spec.showSourceCard) {
    badgeViolations.push('SourceCard مفعّل داخل ريل');
  }
  checks.push({
    name: 'مفيش بادج مصدر ولا بادج AI على الشاشة',
    passed: badgeViolations.length === 0,
    details:
      badgeViolations.length === 0
        ? 'لا يوجد أي بادج مصدر أو بادج AI في المكونات أو الكابشنات'
        : badgeViolations.join(' | '),
  });

  // Extract 1 frame per second (t = 0.5s, 1.5s, 2.5s, ...) in one single fast ffmpeg pass
  const tempFramesDir = fs.mkdtempSync(path.join(repoRoot, 'out', '.frames-verify-'));
  try {
    execFileSync(
      'ffmpeg',
      ['-y', '-v', 'error', '-i', mp4Path, '-vf', 'fps=1', path.join(tempFramesDir, 'frame_%03d.png')],
      { stdio: 'pipe' }
    );
    const framePaths = fs
      .readdirSync(tempFramesDir)
      .filter((f) => f.endsWith('.png'))
      .sort()
      .map((f) => path.join(tempFramesDir, f));

    // Generate labeled 1fps contact sheet
    await generateContactSheet(
      framePaths,
      contactSheetPath,
      expectedDims.width,
      expectedDims.height
    );

    // Check 6 & Check 7: Pixel-by-pixel measurement of caption bottom (78% ± 1%) and full-bleed borders
    const captionMeasurements: number[] = [];
    const captionFailures: string[] = [];
    const borderFailures: string[] = [];
    const shotsEndSec = spec.shots.reduce((acc, s) => acc + s.duration, 0);

    for (let sec = 0; sec < framePaths.length; sec++) {
      const sampleTime = sec + 0.5;
      const { data, info } = await sharp(framePaths[sec])
        .raw()
        .toBuffer({ resolveWithObject: true });

      const activeCaption = spec.captions.find(
        (c) => sampleTime >= c.start + 0.08 && sampleTime <= c.end - 0.08
      );

      let detectedBar: { topPx: number; bottomPx: number } | null = null;
      if (activeCaption) {
        detectedBar = detectCaptionBarBounds(data, info.width, info.height, info.channels);
        if (!detectedBar) {
          captionFailures.push(`الثانية ${sec}s: لم يتم رصد شريط الكابشن الأسود الصلب`);
        } else {
          const ratio = detectedBar.bottomPx / info.height;
          captionMeasurements.push(ratio);
          if (Math.abs(ratio - 0.78) > 0.01) {
            captionFailures.push(
              `الثانية ${sec}s: قاع الكابشن عند ${detectedBar.bottomPx}px (${(ratio * 100).toFixed(2)}%) خارج النطاق 77%..79%`
            );
          }
        }
      }

      // Check full-bleed edges during KenBurns shot timeline (no black bars or inset picture frames)
      if (sampleTime < shotsEndSec - 0.1) {
        const edgeBand = 18;
        const excludeY: [number, number] | undefined = detectedBar
          ? [Math.max(0, detectedBar.topPx - 6), Math.min(info.height - 1, detectedBar.bottomPx + 6)]
          : [Math.floor(info.height * 0.68), Math.floor(info.height * 0.8)];

        const topStats = computeStripStats(
          data,
          info.width,
          info.channels,
          0,
          info.width - 1,
          0,
          edgeBand
        );
        const bottomStats = computeStripStats(
          data,
          info.width,
          info.channels,
          0,
          info.width - 1,
          info.height - 1 - edgeBand,
          info.height - 1
        );
        const leftStats = computeStripStats(
          data,
          info.width,
          info.channels,
          0,
          edgeBand,
          0,
          info.height - 1,
          excludeY
        );
        const rightStats = computeStripStats(
          data,
          info.width,
          info.channels,
          info.width - 1 - edgeBand,
          info.width - 1,
          0,
          info.height - 1,
          excludeY
        );

        const isDeadBlackStrip = (s: { mean: number; stdDev: number; maxVal: number }) =>
          s.mean < 4.5 && s.stdDev < 2.0 && s.maxVal < 12;

        if (isDeadBlackStrip(topStats)) {
          borderFailures.push(`الثانية ${sec}s: شريط أسود علوي مكتشف`);
        }
        if (isDeadBlackStrip(bottomStats)) {
          borderFailures.push(`الثانية ${sec}s: شريط أسود سفلي مكتشف`);
        }
        if (isDeadBlackStrip(leftStats)) {
          borderFailures.push(`الثانية ${sec}s: شريط أسود أيسر مكتشف`);
        }
        if (isDeadBlackStrip(rightStats)) {
          borderFailures.push(`الثانية ${sec}s: شريط أسود أيمن مكتشف`);
        }
      }
    }

    const avgRatio =
      captionMeasurements.length > 0
        ? captionMeasurements.reduce((a, b) => a + b, 0) / captionMeasurements.length
        : 0;
    const avgPx = Math.round(avgRatio * expectedDims.height);

    checks.push({
      name: 'قاع الكابشن 78% (±1%) مقيس بالبكسل',
      passed: captionFailures.length === 0 && captionMeasurements.length > 0,
      details:
        captionFailures.length === 0 && captionMeasurements.length > 0
          ? `تم قياس ${captionMeasurements.length} فريم بالبكسل: قاع الشريط عند ${avgPx}px من ${expectedDims.height}px = ${(avgRatio * 100).toFixed(2)}%`
          : captionFailures.join(' | ') || 'لا توجد كابشنات مقيسة',
    });

    checks.push({
      name: 'مفيش شريط أسود ولا صورة محطوطة جوّه الكادر',
      passed: borderFailures.length === 0,
      details:
        borderFailures.length === 0
          ? `تم فحص الحواف الأربعة في ${framePaths.length} فريم بالبكسل — الصورة تملأ الكادر 100%`
          : borderFailures.join(' | '),
    });
  } finally {
    fs.rmSync(tempFramesDir, { recursive: true, force: true });
  }

  return {
    passed: checks.every((c) => c.passed),
    checks,
    contactSheetPath,
  };
};

// Allow standalone CLI invocation: `pnpm verify videos/<slug>.json out/<video>.mp4`
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const [, , specArg, mp4Arg] = process.argv;
  if (!specArg || !mp4Arg) {
    console.error('Usage: pnpm verify <videos/slug.json> <out/video.mp4>');
    process.exit(1);
  }
  const repoRoot = process.cwd();
  const absSpec = path.resolve(repoRoot, specArg);
  const absMp4 = path.resolve(repoRoot, mp4Arg);
  const sheetPath = absMp4.replace(/\.mp4$/i, '_sheet.png');

  verifyRenderedVideo({
    repoRoot,
    specPath: absSpec,
    mp4Path: absMp4,
    contactSheetPath: sheetPath,
  })
    .then((res) => {
      console.log('\n=== تقرير الفحص الذاتي الإجباري ===');
      for (const c of res.checks) {
        console.log(`${c.passed ? '[PASS]' : '[FAIL]'} ${c.name}: ${c.details}`);
      }
      console.log(`شيت الفريمات: ${res.contactSheetPath}`);
      if (!res.passed) {
        console.error('\nفشل الفحص الذاتي — ممنوع التسليم قبل الإصلاح في المكوّن نفسه.');
        process.exit(1);
      }
      console.log('\nنجح الفحص الذاتي بالكامل.');
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
