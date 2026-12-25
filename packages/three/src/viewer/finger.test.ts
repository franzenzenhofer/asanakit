import { OrthographicCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { parsePose, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { buildFigureScene } from '../scene.js';
import { createFinger, type FingerOptions } from './finger.js';
import type { ScreenPoint, View } from './pick.js';

const skeleton = solvePose(parsePose('asanakit: 3\nkind: pose\nid: standing\nname: Standing\n', 'standing.pose.yaml'));
const figure = buildFigureScene(skeleton, { handles: true });
figure.updateMatrixWorld(true);
const camera = new OrthographicCamera(-1, 1, 1.5, -0.5, 0.1, 10);
camera.position.set(0, 0, 5);
camera.updateMatrixWorld();
const view: View = { rect: { left: 0, top: 0, width: 400, height: 400 }, camera, figure };
const onScreen = ([x, y]: Vec3): ScreenPoint => ({ x: (x + 1) * 200, y: (1.5 - y) * 200 });

const wrist = onScreen(skeleton.landmarks.wristL);
const beside: ScreenPoint = { x: 5, y: 5 };

/** Callbacks that write down what they were told, in order. */
const listen = () => {
  const said: string[] = [];
  const options: Required<FingerOptions> = {
    onPick: (target) => said.push(`pick ${target?.joint ?? target?.bone ?? 'nothing'}`),
    onDrag: ({ bone }) => said.push(`drag ${bone}`),
    onDragEnd: () => said.push('end'),
  };
  return { said, options };
};

describe('a finger on the figure', () => {
  test('that goes down and up again picks, and ends no pull', () => {
    const { said, options } = listen();
    const finger = createFinger(options);
    expect(finger.press(wrist, view, skeleton)).toBe(true);
    finger.letGo();
    expect(said).toEqual(['pick wristL']);
  });

  test('that moves pulls, until it lets go', () => {
    const { said, options } = listen();
    const finger = createFinger(options);
    finger.press(wrist, view, skeleton);
    finger.move({ x: wrist.x + 30, y: wrist.y - 40 }, view);
    finger.letGo();
    finger.move({ x: wrist.x + 60, y: wrist.y - 80 }, view);
    expect(said).toEqual(['pick wristL', 'drag forearmL', 'end']);
  });

  test('that goes down beside the figure holds nothing', () => {
    const { said, options } = listen();
    const finger = createFinger(options);
    expect(finger.press(beside, view, skeleton)).toBe(false);
    finger.move(wrist, view);
    finger.letGo();
    expect(said).toEqual(['pick nothing']);
  });

  test('holds nothing when the caller only wants picks, so the camera can still be turned from there', () => {
    const { said, options } = listen();
    expect(createFinger({ onPick: options.onPick }).press(wrist, view, skeleton)).toBe(false);
    expect(said).toEqual(['pick wristL']);
  });
});
