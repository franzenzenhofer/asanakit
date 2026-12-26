import { parsePose } from '@franzenzenhofer/asanakit-engine';
import { expect, it } from 'vitest';
import { poseText } from '../../tests/store-documents.js';
import { isDrawnWrong } from './drawing-check.js';

const claims = (knee: number, claim: string) => parsePose(`${poseText('tree', 'Tree', knee)}expect: [${claim}]\n`);

it.each([
  ['a straight knee that is bent', claims(90, '{ straight: kneeL }'), true],
  ['a straight knee that is straight', claims(0, '{ straight: kneeL }'), false],
  ['no claim at all', parsePose(poseText('tree', 'Tree', 90)), false],
])('a figure with %s', (_what, pose, isWrong) => {
  expect(isDrawnWrong(pose)).toBe(isWrong);
});
