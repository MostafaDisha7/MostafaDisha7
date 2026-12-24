import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { CoverGenProps } from '../src/components';
import { CoverDataSchema } from '../src/schema';

const main = async () => {
  const [, , imageArg, twoWordsArg, outPrefixArg] = process.argv;
  if (!imageArg || !twoWordsArg) {
    console.error('الاستخدام: pnpm render:cover <image-in-public> "<كلمتين كبار>" [out-prefix]');
    process.exit(1);
  }

  const parsed = CoverDataSchema.parse({
    image: imageArg,
    twoWords: twoWordsArg,
    accentSecondWord: true,
  });

  const repoRoot = process.cwd();
  const outDir = path.join(repoRoot, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const prefix = outPrefixArg || 'cover';

  const bundleLocation = await bundle({
    entryPoint: path.join(repoRoot, 'src', 'index.ts'),
    publicDir: path.join(repoRoot, 'public'),
  });

  const browserExecutable = fs.existsSync('/usr/bin/google-chrome')
    ? '/usr/bin/google-chrome'
    : undefined;

  for (const variant of ['1280x720', '1080x1920'] as const) {
    const inputProps: CoverGenProps = {
      image: parsed.image,
      twoWords: parsed.twoWords,
      variant,
      accentSecondWord: parsed.accentSecondWord,
      showRedFrame: true,
    };
    const comp = await selectComposition({
      serveUrl: bundleLocation,
      id: `Cover-${variant}`,
      inputProps: inputProps as unknown as Record<string, unknown>,
      browserExecutable,
    });
    const outPath = path.join(outDir, `${prefix}_${variant}.png`);
    const out168Path = path.join(outDir, `${prefix}_${variant}_168px.png`);

    await renderStill({
      composition: comp,
      serveUrl: bundleLocation,
      output: outPath,
      inputProps: inputProps as unknown as Record<string, unknown>,
      imageFormat: 'png',
      browserExecutable,
    });
    await sharp(outPath).resize({ width: 168 }).png().toFile(out168Path);
    console.log(`تم إنتاج الكفر: ${outPath} (ومعاينة 168px: ${out168Path})`);
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
