import React from 'react';
import {Composition} from 'remotion';
import {Reel} from './Reel';
export const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel as any}
    durationInFrames={600}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{} as any}
    calculateMetadata={({props}: any) => ({durationInFrames: Math.round(props.duration * 30)})}
  />
);
