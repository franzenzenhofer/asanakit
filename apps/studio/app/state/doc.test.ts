import { beforeEach, describe, expect, it } from 'vitest';
import { blankPose } from '@franzenzenhofer/asanakit-engine';
import {
  commitGesture,
  dispatch,
  forkPose,
  linkSides,
  loadPose,
  openSavedPose,
  pose,
  poseSavedAs,
  redoEdit,
  selectedBone,
  undoEdit,
} from './doc.js';
import { issues, parsed, previewSvg } from './preview.js';
import { storedPose } from '../../tests/stored.js';

const kneeL = () => pose.value.figure?.joints?.shinL;
const bendKnee = (value: number, options = {}): void =>
  dispatch({ type: 'set-joint', bone: 'shinL', channel: 'flex', value }, options);

beforeEach(() => {
  linkSides.value = false;
  loadPose(blankPose());
});

describe('editing the open pose', () => {
  it('edits one limb, or both when the sides are linked', () => {
    bendKnee(40);
    expect(pose.value.figure?.joints).toEqual({ shinL: 40 });
    linkSides.value = true;
    bendKnee(60);
    expect(pose.value.figure?.joints).toEqual({ shinL: 60, shinR: 60 });
  });

  it('undoes and redoes a whole drag as one step', () => {
    bendKnee(10);
    for (const value of [20, 30, 40]) bendKnee(value, { transient: true });
    commitGesture();
    undoEdit();
    expect(kneeL()).toBe(10);
    undoEdit();
    expect(kneeL()).toBeUndefined();
    undoEdit();
    expect(pose.value).toEqual(blankPose());
    redoEdit();
    redoEdit();
    expect(kneeL()).toBe(40);
    redoEdit();
    expect(kneeL()).toBe(40);
  });

  it('records nothing for an edit that changes nothing', () => {
    bendKnee(40);
    dispatch({ type: 'set-bone-mode', bone: 'shinL', mode: 'joint' });
    undoEdit();
    expect(kneeL()).toBeUndefined();
  });

  it('switches a bone to a direction and back without moving the drawing', () => {
    bendKnee(40);
    const drawn = previewSvg.value;
    dispatch({ type: 'set-bone-mode', bone: 'shinL', mode: 'world' });
    expect(pose.value.figure?.world?.shinL).toBeDefined();
    expect(previewSvg.value).toBe(drawn);
    dispatch({ type: 'set-bone-mode', bone: 'shinL', mode: 'joint' });
    expect(kneeL()).toBe(40);
    expect(previewSvg.value).toBe(drawn);
  });
});

describe('the preview', () => {
  it('starts with the traditional figure, the default style', () => {
    expect(previewSvg.value).toContain('data-style="stick"');
  });

  it('draws the pose and names what a body cannot do', () => {
    expect(previewSvg.value).toContain('<svg');
    expect(issues.value).toEqual([]);
    bendKnee(-60);
    expect(issues.value.length).toBeGreaterThan(0);
  });

  it('asks for the side of a pose that is no longer the same on both sides, until it is given', () => {
    bendKnee(40);
    expect(issues.value.map(({ code }) => code)).toContain('side-missing');
    dispatch({ type: 'set-meta', patch: { shows: 'left' } });
    expect(issues.value.map(({ code }) => code)).not.toContain('side-missing');
  });

  it('says what is wrong with a pose that cannot be drawn', () => {
    dispatch({ type: 'set-meta', patch: { name: '' } });
    expect(parsed.value.errors).toHaveLength(1);
    expect(previewSvg.value).toBe('');
    expect(issues.value).toEqual([]);
  });
});

describe('opening another pose', () => {
  it('starts with a fresh history and nothing selected', () => {
    bendKnee(40);
    selectedBone.value = 'shinL';
    openSavedPose(storedPose('mine', 'Mine'));
    expect([pose.value.id, poseSavedAs.value, selectedBone.value]).toEqual(['mine', 'mine', null]);
    undoEdit();
    expect(pose.value.id).toBe('mine');
  });

  it('a fork is a new pose with a name of its own', () => {
    forkPose(storedPose('tree', 'Tree').yaml);
    expect([pose.value.id, pose.value.name, poseSavedAs.value]).toEqual(['tree-variation', 'Tree (variation)', null]);
  });
});
