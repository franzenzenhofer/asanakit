import { completePose, mirrorPose, parseAuthoredPose, validatePose, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { withTrueClaims } from './claims.js';
import { libraryPoses } from './library.js';
import { turned } from './joint-dials.js';

const written = (body: string): PoseSpecInput => parseAuthoredPose(`asanakit: 4\nkind: pose\nid: t\nname: T\n${body}`);
const bend = (pose: PoseSpecInput, value: number): PoseSpecInput => turned(pose, { part: 'shinL', key: 'flex', sides: 'both' }, value);
/** Outside of a gesture the asana before the change is also where it began. */
const changed = (before: PoseSpecInput, next: PoseSpecInput): PoseSpecInput => withTrueClaims(next, before, before);
const faultsIn = (pose: PoseSpecInput): string[] => validatePose(completePose(pose)).map(({ code }) => code).filter((code) => code.startsWith('expect'));

const straight = written('expect: [{ straight: kneeL }, { level: [kneeL, kneeR] }]\n');

describe('what an asana says of itself', () => {
  it('leaves it with the change that makes it false, and the rest stays', () => {
    expect(changed(straight, bend(straight, 60)).expect).toEqual([{ level: ['kneeL', 'kneeR'] }]);
    const order = written('expect: [{ stacked: [chest, hipCenter] }]\n');
    expect(changed(order, turned(order, { part: 'whole', key: 'pitch', sides: 'one' }, 180)).expect).toEqual([]);
  });

  it('is asked of the result of a gesture, and not of what it passes on its way', () => {
    const onTheWay = withTrueClaims(bend(straight, 60), straight, straight);
    expect(onTheWay.expect).toHaveLength(1);
    expect(withTrueClaims(bend(onTheWay, 0), onTheWay, straight).expect).toEqual(straight.expect);
    // A gesture that is taken back gives the asana from the start itself.
    expect(withTrueClaims(straight, onTheWay, straight)).toBe(straight);
  });

  it('is the same object where nothing of the body was changed', () => {
    const wrong = written('expect: [{ bent: elbowR }]\n');
    const named = { ...wrong, name: 'Other' };
    expect(changed(wrong, named)).toBe(named);
    expect(changed(wrong, wrong)).toBe(wrong);
    const unsaid = written('');
    const bent = bend(unsaid, 60);
    expect(changed(unsaid, bent)).toBe(bent);
  });

  it('gives the very object of the edit where every claim is still true', () => {
    const turnedRound = turned(straight, { part: 'whole', key: 'yaw', sides: 'one' }, 30);
    expect(changed(straight, turnedRound)).toBe(turnedRound);
  });

  it('goes to the other side with the body', () => {
    const pose = written('shows: left\nexpect: [{ bent: kneeL }]\nfigure: { joints: { shinL: 90 } }\n');
    expect(changed(pose, mirrorPose(pose)).expect).toEqual([{ bent: 'kneeR' }]);
  });

  it('never stays false after a knee of any asana of the Library was straightened', () => {
    const talking = libraryPoses().map(({ pose }): PoseSpecInput => pose)
      .filter((pose) => faultsIn(changed(pose, turned(pose, { part: 'shinL', key: 'flex', sides: 'one' }, 0))).length > 0);
    expect(talking.map(({ id }) => id)).toEqual([]);
  });
});
