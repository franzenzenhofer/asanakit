import { describe, expect, test } from 'vitest';
import { completePose, DEFAULT_STYLE_ID, parsePose, resolveCamera, solvePose, type StyleId } from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml, buildViewerHtml } from './html.js';

const SKELETON = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' }));

/** Stands for the bundle. It closes a script tag, as a string inside the real one may. */
const BUNDLE = 'window.shown = "</script>";';

const html = buildViewerHtml(SKELETON, {
  bundle: BUNDLE,
  title: 'Mountain <Pose>',
  subtitle: 'Tāḍāsana',
  camera: resolveCamera('three-quarter'),
  engaged: ['quadriceps'],
});

describe('buildViewerHtml', () => {
  test('is a complete standalone HTML document', () => {
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('</html>');
    expect(html).toContain('window.ASANAKIT_VIEWER');
  });

  test('runs the bundle it is given, after the data the bundle reads', () => {
    const at = html.indexOf('window.shown = "<\\/script>";');
    expect(at).toBeGreaterThan(html.indexOf('window.ASANAKIT_VIEWER ='));
  });

  test('embeds the solved skeleton and the muscle highlights', () => {
    expect(html).toContain('"hipCenter"');
    expect(html).toContain('"quadriceps"');
    expect(html).toContain('"azimuth":-45');
  });

  test('loads nothing from the network: no external scripts, styles or fetches', () => {
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+href=/);
    expect(html).not.toMatch(/@import/);
    expect(html).not.toMatch(/fetch\(["'`]http/);
  });

  test('keeps the light theme: white background, dark ink', () => {
    expect(html).toContain('background: #ffffff');
  });

  test('escapes the pose name so it cannot inject markup', () => {
    expect(html).toContain('Mountain &lt;Pose&gt;');
    // The raw name may appear inside the JSON payload (harmless there, since
    // every `</` is escaped) but never in the HTML itself.
    const markup = html.slice(0, html.indexOf('<script>'));
    expect(markup).not.toContain('Mountain <Pose>');
  });

  test('never closes a script tag early, even with </script> in the data', () => {
    const scripts = html.split('<script>').length - 1;
    const closers = html.split('</script>').length - 1;
    expect(scripts).toBe(2);
    expect(closers).toBe(2);
  });
});

test('a page shows its figure in one style, in 3D and in every picture', () => {
  const pose = completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' });
  const ruled = buildShowcaseHtml([{ pose, skeleton: SKELETON }], { bundle: BUNDLE, style: 'blueprint' });
  expect(ruled).toContain('"style":"blueprint"');
  expect(ruled.match(/data-style="blueprint"/g)).toHaveLength(5);
  expect(html).toContain(`"style":"${DEFAULT_STYLE_ID}"`);
});

test('a page in a style nobody knows is an error, and not a page in the default style', () => {
  const style = 'ink' as StyleId;
  const pose = completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' });
  const message = 'Unknown style "ink". Available: stick, ';
  expect(() => buildViewerHtml(SKELETON, { bundle: BUNDLE, title: 'T', camera: resolveCamera('front'), style })).toThrow(message);
  expect(() => buildShowcaseHtml([{ pose, skeleton: SKELETON }], { bundle: BUNDLE, style })).toThrow(message);
});

describe('buildShowcaseHtml', () => {
  const entryOf = (id: string) => {
    const pose = parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: ${id}\n`, `${id}.pose.yaml`);
    return { pose, skeleton: solvePose(pose) };
  };

  test('one pose: the bundle and the same body from five cameras, no pose picker', () => {
    const page = buildShowcaseHtml([entryOf('one')], { bundle: BUNDLE });
    expect(page).toContain('window.shown');
    expect(page.match(/<figure data-pose-card="one">/g)).toHaveLength(5);
    expect(page).not.toContain('<nav>');
  });

  test('more poses: a button and a card for each', () => {
    const page = buildShowcaseHtml([entryOf('one'), entryOf('two')], { bundle: BUNDLE, title: 'Two' });
    expect(page).toContain('<title>Two - asanakit</title>');
    for (const id of ['one', 'two']) {
      expect(page).toContain(`data-asanakit-pose="${id}"`);
      expect(page).toContain(`data-pose-card="${id}"`);
    }
  });

  test('no pose is an error', () => {
    expect(() => buildShowcaseHtml([], { bundle: BUNDLE })).toThrow('Nothing to show');
  });
});

test('a showcase refuses two poses with one id, because its buttons find a pose by the id', () => {
  const pose = completePose({ asanakit: 3, kind: 'pose', id: 'standing', name: 'Standing' });
  const entry = { pose, skeleton: SKELETON };
  expect(() => buildShowcaseHtml([entry, entry], { bundle: BUNDLE })).toThrow('Two poses of the page have the id "standing"');
});
