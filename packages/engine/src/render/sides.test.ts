import { describe, expect, test } from 'vitest';
import { parsePose } from '../format/index.js';
import { renderSvg } from './index.js';

describe('left and right, told apart from the 3D model', () => {
  const pose = parsePose('asanakit: 3\nkind: pose\nid: t\nname: T\n', 't.pose.yaml');

  // A bone is a PEN MARK now - a filled outline - so its colour is its fill.
  test('left bones take the left ink, right bones the base ink', () => {
    const svg = renderSvg(pose, { camera: 'side' });
    expect(svg).toMatch(/data-bone="thighL" data-side="left"[^/]*fill="#6b6b6b"/);
    expect(svg).toMatch(/data-bone="thighR" data-side="right"[^/]*fill="#111111"/);
  });

  test('the colors are configurable per render', () => {
    const svg = renderSvg(pose, { styleOverride: { figure: { strokeLeft: '#ff0000', stroke: '#00ff00' } } });
    expect(svg).toMatch(/data-bone="thighL"[^/]*fill="#ff0000"/);
    expect(svg).toMatch(/data-bone="thighR"[^/]*fill="#00ff00"/);
  });

  test('a ruled style still strokes them, as a ruled style should', () => {
    const svg = renderSvg(pose, { style: 'blueprint', camera: 'side' });
    expect(svg).toMatch(/data-bone="thighL"[^/]*stroke="#7591b3"/);
  });
});
