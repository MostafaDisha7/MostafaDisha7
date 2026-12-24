import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CoverGenProps } from '../src/components';
import { VideoSpecSchema } from '../src/schema';
import { verifyRenderedVideo } from './verify-video';

const formatTodayDate = (): string => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const sanitizeTopicForFilename = (topic: string): string =>
  topic
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-');

const main = async () => {
  const args = process.argv.slice(2);
  const specArg = args.find((a) => !a.startsWith('--'));
  const dateOverride = args
    .find((a) => a.startsWith('--date='))
    ?.split('=')[1]
    ?.trim();

  if (!specArg) {
    console.error('الاستخدام: pnpm render videos/<slug>.json [--date=YYYY-MM-DD]');
    process.exit(1);
  }

  const repoRoot = process.cwd();
  const specPath = path.resolve(repoRoot, specArg);
  if (!fs.existsSync(specPath)) {
    console.error(`ملف البيانات غير موجود: ${specPath}`);
    process.exit(1);
  }

  // 1. Pre-flight schema & rule check BEFORE launching headless Chrome
  const rawJson = JSON.parse(fs.readFileSync(specPath, 'utf-8'));
  const spec = VideoSpecSchema.parse(rawJson);

  const datePrefix = dateOverride || formatTodayDate();
  const topicSlug = sanitizeTopicForFilename(
    spec.topic || spec.title.split(/[:—\-]/)[0] || path.basename(specPath, '.json')
  );
  const silentSuffix = spec.audio === null ? '_صامت' : '';
  const baseName = `${datePrefix}_${topicSlug}${silentSuffix}`;

  const outDir = path.join(repoRoot, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  const tempRenderMp4 = path.join(outDir, `.raw_${baseName}.mp4`);
  const finalMp4Path = path.join(outDir, `${baseName}.mp4`);
  const finalJsonPath = path.join(outDir, `${baseName}.json`);
  const contactSheetPath = path.join(outDir, `${baseName}_sheet.png`);

  console.log(`[1/4] تجهيز حزمة Remotion لملف: ${path.relative(repoRoot, specPath)}`);
  const bundleLocation = await bundle({
    entryPoint: path.join(repoRoot, 'src', 'index.ts'),
    publicDir: path.join(repoRoot, 'public'),
  });

  const browserExecutable = fs.existsSync('/usr/bin/google-chrome')
    ? '/usr/bin/google-chrome'
    : undefined;

  const inputProps = { spec };
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'DataVideo',
    inputProps,
    browserExecutable,
  });

  console.log(
    `[2/4] رندر الفيديو (${composition.width}x${composition.height} @ ${composition.fps}fps، ${composition.durationInFrames} فريم)...`
  );
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'h264',
    outputLocation: tempRenderMp4,
    inputProps,
    muted: spec.audio === null,
    crf: 18,
    pixelFormat: 'yuv420p',
    browserExecutable,
  });

  // Guarantee zero audio track in container when spec.audio === null
  if (spec.audio === null) {
    execFileSync(
      'ffmpeg',
      ['-y', '-v', 'error', '-i', tempRenderMp4, '-c:v', 'copy', '-an', '-movflags', '+faststart', finalMp4Path],
      { stdio: 'pipe' }
    );
    fs.rmSync(tempRenderMp4, { force: true });
  } else {
    fs.renameSync(tempRenderMp4, finalMp4Path);
  }

  // Copy JSON next to rendered MP4
  fs.copyFileSync(specPath, finalJsonPath);

  // Optionally render covers (1280x720 and 1080x1920 + 168px legibility previews) if defined in JSON
  if (spec.cover) {
    console.log('[2.5/4] رندر الكفر بالمقاسين (1280x720 و 1080x1920) + معاينة 168 بكسل...');
    for (const variant of ['1280x720', '1080x1920'] as const) {
      const coverProps: CoverGenProps = {
        image: spec.cover.image,
        twoWords: spec.cover.twoWords,
        variant,
        focalPoint: spec.cover.focalPoint,
        accentSecondWord: spec.cover.accentSecondWord,
        showRedFrame: true,
      };
      const coverComp = await selectComposition({
        serveUrl: bundleLocation,
        id: `Cover-${variant}`,
        inputProps: coverProps as unknown as Record<string, unknown>,
        browserExecutable,
      });
      const coverOut = path.join(outDir, `${baseName}_cover_${variant}.png`);
      await renderStill({
        composition: coverComp,
        serveUrl: bundleLocation,
        output: coverOut,
        inputProps: coverProps as unknown as Record<string, unknown>,
        imageFormat: 'png',
        browserExecutable,
      });
      // Generate 168px-wide legibility check preview
      await sharp(coverOut)
        .resize({ width: 168 })
        .png()
        .toFile(path.join(outDir, `${baseName}_cover_${variant}_168px.png`));
    }
  }

  console.log('[3/4] طباعة شيت الفريمات (1 فريم/ثانية) وتشغيل الفحص الذاتي الإجباري...');
  const verification = await verifyRenderedVideo({
    repoRoot,
    specPath,
    mp4Path: finalMp4Path,
    contactSheetPath,
  });

  console.log('\n=== نتيجة الفحص الذاتي الإجباري ===');
  for (const check of verification.checks) {
    console.log(`${check.passed ? 'PASS' : 'FAIL'} | ${check.name} -> ${check.details}`);
  }

  if (!verification.passed) {
    // Quarantine failed output so a broken file can never be accidentally delivered
    const failedMp4 = finalMp4Path.replace(/\.mp4$/, '.FAILED.mp4');
    fs.renameSync(finalMp4Path, failedMp4);
    console.error(
      `\n[4/4] فشل الفحص الذاتي! تم عزل الملف المرفوض في ${path.basename(failedMp4)} ومنع التسليم.`
    );
    process.exit(1);
  }

  console.log('\n[4/4] جاهز للتسليم بعد الفحص البصري لشيت الفريمات:');
  console.log(`  - MP4 : ${finalMp4Path}`);
  console.log(`  - JSON: ${finalJsonPath}`);
  console.log(`  - Sheet (1fps): ${contactSheetPath}`);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
