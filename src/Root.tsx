import React from 'react';
import {Composition} from 'remotion';
import '@fontsource-variable/inter';
import type {GameConfig} from './core/types';
import {ChessEdit, dimsFor, durationFor} from './video/ChessEdit';
import northern from '../examples/northern-gambit.json';

const defaultConfig = northern as GameConfig;

export const Root: React.FC = () => {
  return (
    <Composition
      id="ChessEdit"
      component={ChessEdit}
      durationInFrames={Math.ceil(durationFor(defaultConfig) * 60)}
      fps={60}
      width={1080}
      height={1350}
      defaultProps={{config: defaultConfig}}
      calculateMetadata={({props}) => {
        const config = (props as {config: GameConfig}).config;
        const fps = config.fps ?? 60;
        const dims = dimsFor(config);
        return {
          fps,
          width: dims.width,
          height: dims.height,
          durationInFrames: Math.ceil(durationFor(config) * fps),
        };
      }}
    />
  );
};
