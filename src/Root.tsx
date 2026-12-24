import React from 'react';
import { Composition, Still } from 'remotion';
import {
  CaptionCard,
  CoverGen,
  CoverGenProps,
  EndCard,
  KenBurns,
  RedFrame,
  RedStringBoard,
  SourceCard,
} from './components';
import { useEnsureFontsLoaded } from './fonts';
import { parseDimensions, VideoSpec, VideoSpecSchema } from './schema';
import {
  computeTotalDurationInFrames,
  VideoComposition,
  VideoCompositionProps,
} from './VideoComposition';

const DEFAULT_PREVIEW_SPEC: VideoSpec = {
  title: 'آلة أنتيكيثيرا: أول كمبيوتر في التاريخ',
  topic: 'أنتيكيثيرا',
  size: '1080x1920',
  fps: 30,
  shots: [
    {
      image: 'assets/antikythera/03-fragment-a-nama.jpg',
      duration: 4,
      motion: 'zoom-in',
      focalPoint: { x: 50, y: 50 },
    },
  ],
  captions: [
    {
      text: 'سنة 1900 قدام جزيرة يونانية',
      start: 0,
      end: 4,
      mode: 'word-by-word',
    },
  ],
  audio: null,
  sources: [
    {
      title: 'The Antikythera Mechanism Research Project',
      archive: 'Nature / National Archaeological Museum, Athens',
      year: '2006',
    },
  ],
};

const FontAwareCover: React.FC<CoverGenProps> = (props) => {
  useEnsureFontsLoaded();
  return <CoverGen {...props} />;
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Main Data-Driven Video Composition used by `pnpm render videos/<slug>.json` */}
      <Composition<any, VideoCompositionProps>
        id="DataVideo"
        component={VideoComposition}
        defaultProps={{ spec: DEFAULT_PREVIEW_SPEC }}
        fps={30}
        width={1080}
        height={1920}
        durationInFrames={120}
        calculateMetadata={({ props }) => {
          const parsed = VideoSpecSchema.parse(props.spec);
          const { width, height } = parseDimensions(parsed.size);
          return {
            fps: parsed.fps,
            width,
            height,
            durationInFrames: computeTotalDurationInFrames(parsed),
            props: { spec: parsed },
          };
        }}
      />

      {/* Cover Generators (1280x720 & 1080x1920) */}
      <Still
        id="Cover-1280x720"
        component={FontAwareCover as unknown as React.FC<Record<string, unknown>>}
        width={1280}
        height={720}
        defaultProps={{
          image: 'assets/antikythera/03-fragment-a-nama.jpg',
          twoWords: 'كمبيوتر الإغريق',
          variant: '1280x720',
          focalPoint: { x: 50, y: 50 },
          accentSecondWord: true,
          showRedFrame: true,
        }}
      />
      <Still
        id="Cover-1080x1920"
        component={FontAwareCover as unknown as React.FC<Record<string, unknown>>}
        width={1080}
        height={1920}
        defaultProps={{
          image: 'assets/antikythera/03-fragment-a-nama.jpg',
          twoWords: 'كمبيوتر الإغريق',
          variant: '1080x1920',
          focalPoint: { x: 50, y: 50 },
          accentSecondWord: true,
          showRedFrame: true,
        }}
      />

      {/* Studio Component Catalog Previews */}
      <Composition
        id="Preview-CaptionCard"
        component={() => {
          useEnsureFontsLoaded();
          return (
            <div style={{ width: '100%', height: '100%', backgroundColor: '#27272A' }}>
              <CaptionCard text="جوه الصخرة دي تروس برونز دقيقة" mode="word-by-word" />
            </div>
          );
        }}
        durationInFrames={90}
        fps={30}
        width={1080}
        height={1920}
      />

      <Composition
        id="Preview-KenBurns"
        component={() => (
          <KenBurns
            src="assets/antikythera/03-fragment-a-nama.jpg"
            motion="zoom-in"
            focalPoint={{ x: 50, y: 50 }}
          />
        )}
        durationInFrames={120}
        fps={30}
        width={1080}
        height={1920}
      />

      <Composition
        id="Preview-RedFrame"
        component={() => (
          <div style={{ width: '100%', height: '100%', backgroundColor: '#0D0D0F' }}>
            <RedFrame inset={28} thickness={6} />
          </div>
        )}
        durationInFrames={60}
        fps={30}
        width={1920}
        height={1080}
      />

      <Composition
        id="Preview-SourceCard"
        component={() => {
          useEnsureFontsLoaded();
          return (
            <SourceCard
              episodeTitle="آلة أنتيكيثيرا: الصندوق اللي سبق عصره بألف سنة"
              sources={[
                {
                  title: 'Decoding the Ancient Greek Astronomical Calculator',
                  archive: 'Nature Vol. 444',
                  year: '2006',
                  reference: 'Freeth et al.',
                },
                {
                  title: 'Gears from the Greeks: The Antikythera Mechanism',
                  archive: 'American Philosophical Society',
                  year: '1974',
                  reference: 'Derek J. de Solla Price',
                },
              ]}
            />
          );
        }}
        durationInFrames={120}
        fps={30}
        width={1920}
        height={1080}
      />

      <Composition
        id="Preview-EndCard"
        component={() => {
          useEnsureFontsLoaded();
          return (
            <EndCard
              nextEpisodeNumber={133}
              nextEpisodeTitle="المخطوطة اللي محدش فك شفرتها لحد النهارده"
              teaser="كتاب كامل مرسوم بنباتات مش موجودة على كوكب الأرض.. ومكتوب بلغة ملهاش أثر."
            />
          );
        }}
        durationInFrames={120}
        fps={30}
        width={1920}
        height={1080}
      />

      <Composition
        id="Preview-RedStringBoard"
        component={() => {
          useEnsureFontsLoaded();
          return (
            <RedStringBoard
              heading="خيط الأدلة: حطام 1900"
              nodes={[
                {
                  id: 'shipwreck',
                  image: 'assets/antikythera/03-fragment-a-nama.jpg',
                  label: 'القطعة A — أثينا',
                  x: 24,
                  y: 42,
                },
                {
                  id: 'xray',
                  image: 'assets/antikythera/04-gear-mapping.jpg',
                  label: 'خريطة التروس — 30 ترس',
                  x: 52,
                  y: 62,
                },
                {
                  id: 'model',
                  image: 'assets/antikythera/09-full-mechanism-hall.jpg',
                  label: 'النموذج الكامل',
                  x: 78,
                  y: 38,
                },
              ]}
              connections={[
                { from: 'shipwreck', to: 'xray' },
                { from: 'xray', to: 'model' },
              ]}
            />
          );
        }}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
