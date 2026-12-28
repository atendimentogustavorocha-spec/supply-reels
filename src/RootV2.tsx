import React from 'react';
import {Composition} from 'remotion';
import {ReelV2} from './V2';
export const RootV2: React.FC = () => (
  <Composition
    id="ReelV2"
    component={ReelV2 as any}
    durationInFrames={600}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{} as any}
    calculateMetadata={({props}: any) => ({durationInFrames: Math.round(props.duration * 30)})}
  />
);
