import { FORMAT_VERSION, type PoseSpecInput } from '../format/index.js';
import { defaultProp } from './default-prop.js';

/** A fresh figure standing in anatomical neutral on a mat: the blank canvas. */
export const blankPose = (): PoseSpecInput => ({
  asanakit: FORMAT_VERSION,
  kind: 'pose',
  id: 'my-asana',
  name: 'My Asana',
  contact: ['toeL', 'toeR'],
  camera: 'front',
  figure: {},
  props: [defaultProp('mat')],
});
