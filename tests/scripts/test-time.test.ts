/** The time of a test is put down to what the innermost known function does. */
import { describe, expect, test } from 'vitest';
import { type CpuProfile, kindOf, spentIn } from '../../scripts/test-time.js';

const frame = (name: string, url = ''): { readonly name: string; readonly url: string } => ({ name, url });
const ENGINE = frame('renderSvg', '/repo/packages/engine/src/render/svg.ts');
const READER = frame('pathContours', '/repo/tests/render/path-points.ts');
const CHECK = frame('isNear', '/repo/tests/render/contour-lines.ts');
const VITEST = frame('runTest', '/repo/node_modules/vitest/dist/runner.js');

describe('what a stack is spent on', () => {
  test.each([
    ['drawing', [frame('sin'), ENGINE, CHECK, VITEST]],
    ['reading', [frame('split'), READER, CHECK, VITEST]],
    ['check', [CHECK, READER, VITEST]],
    ['library', [frame('parsePose', '/repo/packages/engine/src/format/parse.ts'), frame('bundledLibrary', '/repo/packages/cli/src/load.ts'), CHECK]],
    ['memory', [frame('(garbage collector)'), ENGINE]],
    ['start', [frame('compile'), VITEST]],
  ] as const)('%s', (kind, stack) => {
    expect(kindOf(stack)).toBe(kind);
  });
});

test('the seconds of a profile are summed by kind and by function, and waiting counts nothing', () => {
  const node = (id: number, { name, url }: ReturnType<typeof frame>, children: readonly number[] = []): CpuProfile['nodes'][number] =>
    ({ id, callFrame: { functionName: name, url }, children });
  const nodes = [node(1, frame('(root)'), [2, 5]), node(2, CHECK, [3, 4]), node(3, ENGINE), node(4, READER), node(5, frame('(idle)'))];
  const { kinds, functions } = spentIn({ nodes, samples: [3, 4, 2, 5], timeDeltas: [3e6, 2e6, 1e6, 9e6] });
  expect(kinds).toEqual({ drawing: 3, reading: 2, check: 1, library: 0, memory: 0, start: 0 });
  expect(functions.get('isNear (contour-lines.ts)')).toBe(6);
});
