/** Every bundled asana with all its marks, and one with those that no bundled one has: the PDF has what the SVG has. */
import { readFontFile } from '@franzenzenhofer/asanakit';
import { CAMERA_PRESET_IDS, parsePose, renderSvg, STYLE_IDS } from '@franzenzenhofer/asanakit-engine';
import { svgToPdf } from '@franzenzenhofer/asanakit-pdf';
import { expect, test } from 'vitest';
import { breathe } from '../render/breathe.js';
import { asanasFor } from '../sample.js';
import { paintedInPdf, paintedInSvg } from './painted.js';

const poses = asanasFor(import.meta.url);

/** A single picture has marks that no sheet prints: titles, cues, gaze, breath, dots and annotations. */
test.each(STYLE_IDS)('every bundled pose in the style %s with all its marks, from several sides', async (style) => {
  const svgs: string[] = [];
  for (const pose of poses) {
    const camera = CAMERA_PRESET_IDS[svgs.length % CAMERA_PRESET_IDS.length] ?? 'front';
    svgs.push(renderSvg(pose, { style, title: true, caption: true, gaze: true, breath: true, camera, styleOverride: { figure: { joints: 'dots' } } }));
    await breathe();
  }
  const inPdf = await paintedInPdf(await svgToPdf(svgs, { title: 'All', readFont: readFontFile }));
  expect(inPdf).toEqual(svgs.map(paintedInSvg));
});

test('a pose with every kind of annotation, which no bundled pose has', async () => {
  const pose = parsePose(`asanakit: 4
kind: pose
id: marked
name: Marked
annotations:
  - { type: angle, at: kneeL, from: hipJointL, to: ankleL, label: Knee }
  - { type: line, from: shoulderL, to: hipJointL, label: Side }
  - { type: plumb, at: headCenter }
  - { type: arrow, from: wristR, to: headCenter, curve: 0.1, label: Lift }
  - { type: label, at: wristL, text: Long }
  - { type: point, at: hipJointR, label: Hip }
`, 'marked.pose.yaml');
  const svg = renderSvg(pose);
  const [inPdf] = await paintedInPdf(await svgToPdf([svg], { title: 'Marked', readFont: readFontFile }));
  expect(inPdf).toEqual(paintedInSvg(svg));
  expect(inPdf?.texts).toEqual(expect.arrayContaining(['Knee', 'Side', 'Lift', 'Long', 'Hip']));
});
