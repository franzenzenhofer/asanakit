import { completePose, parseAuthoredPose } from '@franzenzenhofer/asanakit-engine';
import { expect, it } from 'vitest';
import { bundledText } from '../../tests/store-documents.js';
import { readyProps, type BodyProp, type ReadyProp } from './ready-props.js';

const pose = (id: string) => parseAuthoredPose(bundledText(id));
const ready = (of: ReturnType<typeof pose>, type: BodyProp): ReadyProp => readyProps(of).find((prop) => prop.type === type) as ReadyProp;

it('offers six props, always in the same order', () => {
  expect(readyProps(pose('tadasana')).map(({ type }) => type)).toEqual(['block', 'strap', 'wall', 'chair', 'bolster', 'blanket']);
});

it('shows the asana with the prop, and a tap gives exactly that', () => {
  const { isThere, pose: shown, next } = ready(pose('utkatasana'), 'chair');
  expect(isThere).toBe(false);
  expect(shown?.props.map(({ type }) => type)).toContain('chair');
  expect(next && completePose(next)).toEqual(shown);
});

it('shows the asana as it is when the prop is there, and a tap takes it away', () => {
  const { isThere, pose: shown, next } = ready(pose('viparita-karani'), 'wall');
  expect(isThere).toBe(true);
  expect(shown).toEqual(completePose(pose('viparita-karani')));
  expect(next?.props?.map(({ type }) => type)).not.toContain('wall');
});

it('has no picture of a prop that the asana has no use for', () => {
  expect(ready(pose('tadasana'), 'chair')).toEqual({ type: 'chair', isThere: false, pose: undefined, next: undefined });
});
