import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from 'remotion';
import {
  CaptionCard,
  EndCard,
  KenBurns,
  RedStringBoard,
  SourceCard,
} from './components';
import { useEnsureFontsLoaded } from './fonts';
import { VideoSpec } from './schema';
import { COLORS } from './theme';

export type VideoCompositionProps = {
  spec: VideoSpec;
};

const resolveAsset = (src: string): string => {
  if (/^(https?:|data:|blob:)/.test(src)) {
    return src;
  }
  return staticFile(src.replace(/^\.?\//, ''));
};

export const computeTotalDurationInFrames = (spec: VideoSpec): number => {
  const fps = spec.fps ?? 30;
  const shotsSec = spec.shots.reduce((sum, s) => sum + s.duration, 0);
  const boardSec = spec.redStringBoard?.duration ?? 0;
  const sourceSec = spec.showSourceCard?.duration ?? 0;
  const endSec = spec.endCard?.duration ?? 0;
  return Math.max(1, Math.round((shotsSec + boardSec + sourceSec + endSec) * fps));
};

export const VideoComposition: React.FC<VideoCompositionProps> = ({ spec }) => {
  useEnsureFontsLoaded();
  const { fps } = useVideoConfig();

  // Compute exact contiguous frame ranges so no 1-frame black flicker ever occurs between shots
  let cursorSec = 0;
  const shotTimeline = spec.shots.map((shot) => {
    const fromFrame = Math.round(cursorSec * fps);
    cursorSec += shot.duration;
    const toFrame = Math.round(cursorSec * fps);
    return {
      shot,
      fromFrame,
      durationInFrames: Math.max(1, toFrame - fromFrame),
    };
  });

  const boardSegment = spec.redStringBoard
    ? (() => {
        const fromFrame = Math.round(cursorSec * fps);
        cursorSec += spec.redStringBoard.duration;
        const toFrame = Math.round(cursorSec * fps);
        return {
          data: spec.redStringBoard,
          fromFrame,
          durationInFrames: Math.max(1, toFrame - fromFrame),
        };
      })()
    : null;

  const sourceSegment = spec.showSourceCard
    ? (() => {
        const fromFrame = Math.round(cursorSec * fps);
        cursorSec += spec.showSourceCard.duration;
        const toFrame = Math.round(cursorSec * fps);
        return {
          data: spec.showSourceCard,
          fromFrame,
          durationInFrames: Math.max(1, toFrame - fromFrame),
        };
      })()
    : null;

  const endSegment = spec.endCard
    ? (() => {
        const fromFrame = Math.round(cursorSec * fps);
        cursorSec += spec.endCard.duration;
        const toFrame = Math.round(cursorSec * fps);
        return {
          data: spec.endCard,
          fromFrame,
          durationInFrames: Math.max(1, toFrame - fromFrame),
        };
      })()
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.pureBlack }}>
      {/* Visual Shot Track — Full-bleed KenBurns only, zero source badges, zero AI badges */}
      {shotTimeline.map(({ shot, fromFrame, durationInFrames }, index) => (
        <Sequence
          key={`shot-${index}-${shot.image}`}
          from={fromFrame}
          durationInFrames={durationInFrames}
          name={`Shot-${index + 1}`}
        >
          <KenBurns
            src={shot.image}
            motion={shot.motion}
            focalPoint={shot.focalPoint}
            intensity={shot.intensity}
          />
        </Sequence>
      ))}

      {/* Optional Long-Form RedStringBoard */}
      {boardSegment ? (
        <Sequence
          from={boardSegment.fromFrame}
          durationInFrames={boardSegment.durationInFrames}
          name="RedStringBoard"
        >
          <RedStringBoard
            nodes={boardSegment.data.nodes}
            connections={boardSegment.data.connections}
            heading={boardSegment.data.heading}
          />
        </Sequence>
      ) : null}

      {/* Optional Long-Form SourceCard */}
      {sourceSegment ? (
        <Sequence
          from={sourceSegment.fromFrame}
          durationInFrames={sourceSegment.durationInFrames}
          name="SourceCard"
        >
          <SourceCard
            sources={spec.sources}
            heading={sourceSegment.data.heading}
            episodeTitle={spec.title}
          />
        </Sequence>
      ) : null}

      {/* Optional EndCard */}
      {endSegment ? (
        <Sequence
          from={endSegment.fromFrame}
          durationInFrames={endSegment.durationInFrames}
          name="EndCard"
        >
          <EndCard
            label={endSegment.data.label}
            nextEpisodeNumber={endSegment.data.nextEpisodeNumber}
            nextEpisodeTitle={endSegment.data.nextEpisodeTitle}
            teaser={endSegment.data.teaser}
          />
        </Sequence>
      ) : null}

      {/* Caption Track — Solid black sharp bar with bottom locked at 78% frame height */}
      {spec.captions.map((cap, index) => {
        const fromFrame = Math.round(cap.start * fps);
        const endFrame = Math.round(cap.end * fps);
        const durationInFrames = Math.max(1, endFrame - fromFrame);
        return (
          <Sequence
            key={`caption-${index}-${fromFrame}`}
            from={fromFrame}
            durationInFrames={durationInFrames}
            name={`Caption-${index + 1}`}
          >
            <CaptionCard text={cap.text} mode={cap.mode} />
          </Sequence>
        );
      })}

      {/* Audio Track — Mounted strictly when spec.audio is non-null */}
      {spec.audio ? <Audio src={resolveAsset(spec.audio)} /> : null}
    </AbsoluteFill>
  );
};
