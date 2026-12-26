import { completePose, parseAuthoredPose, projectLandmarks, serializePose, type CameraInput, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { cameraChoices, cameraChosen, cameraDials, cameraTurned, chosenCamera } from './camera-dials.js';

const seenFrom = (camera?: CameraInput): PoseSpecInput =>
  ({ ...parseAuthoredPose('asanakit: 3\nkind: pose\nid: t\nname: T\n'), ...(camera === undefined ? {} : { camera }) });
const words = (camera?: CameraInput): readonly string[] => cameraDials(seenFrom(camera)).map((dial) => dial.words);

describe('the camera of an asana', () => {
  it('is said in words', () => {
    expect(words()).toEqual(['from the front', 'level', 'upright']);
    expect(words({ azimuth: 30, elevation: 20, roll: 10 })).toEqual(["30° toward the figure's left side", '20° from above', '10° to the left of the picture']);
    expect(words({ azimuth: -30, elevation: -20, roll: -10 })).toEqual(["30° toward the figure's right side", '20° from below', '10° to the right of the picture']);
    expect(words({ azimuth: 180, elevation: 90 })).toEqual(['from the back', 'straight from above', 'upright']);
    expect(words('bottom')[1]).toBe('straight from below');
  });

  it('tilts the picture to the side that the words name', () => {
    const pose = completePose(seenFrom({ roll: 20 }));
    const { headTop, hipCenter } = projectLandmarks(pose);
    expect(headTop.x).toBeLessThan(hipCenter.x);
  });

  it('turns by one angle and keeps the others', () => {
    const turned = cameraTurned(seenFrom({ azimuth: 30, elevation: 20 }), 'elevation', 25);
    expect(turned.camera).toEqual({ azimuth: 30, elevation: 25, roll: 0 });
    expect(chosenCamera(turned)).toBe('drawn');
  });

  it('gets its name back where it has one, so the text is the same as before', () => {
    const away = cameraTurned(seenFrom(), 'azimuth', 5);
    expect(serializePose(away)).not.toBe(serializePose(seenFrom()));
    expect(serializePose(cameraTurned(away, 'azimuth', 0))).toBe(serializePose(seenFrom()));
  });

  it('is one of the views with a name, or has angles of its own, which stay when they are chosen again', () => {
    const own = seenFrom({ azimuth: 30 });
    expect(cameraChoices({ azimuth: 30 }).map(({ label }) => label)).toEqual(['Its own angles', 'Front', 'Back', 'Left', 'Right', '3/4', 'Top']);
    expect(cameraChosen(own, 'top').camera).toBe('top');
    expect(cameraChosen(own, 'drawn').camera).toEqual({ azimuth: 30 });
  });
});
