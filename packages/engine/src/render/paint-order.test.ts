import { describe, expect, test } from 'vitest';
import { inPaintOrder, type Mark, type Primitive, type PropMark, type Segment, withProps } from './paint-order.js';
import { el } from './svg.js';

const mark = (key: string, depth: number): Primitive => ({ key, depth, node: el(key), lines: [[[0, 0, depth], [0, 1, depth]]] });
const namesOf = (marks: readonly Mark[]): string[] => marks.map(({ node }) => node.name);

describe('the parts of a body', () => {
  test('the farthest goes down first', () => {
    expect(namesOf(inPaintOrder([mark('near', 0.2), mark('far', -0.3), mark('between', 0)]))).toEqual(['far', 'between', 'near']);
  });

  test('equal depths are in the order of code points, so the locale of a machine cannot reorder a picture', () => {
    expect(namesOf(inPaintOrder([mark('a-bone', 0), mark('B-bone', 0)]))).toEqual(['B-bone', 'a-bone']);
    expect(namesOf(inPaintOrder([mark('a-bone', 0), mark('B-bone', 1e-6)]))).toEqual(['B-bone', 'a-bone']);
  });
});

/** A prop at a depth that hides whatever has a smaller one. */
const prop = (name: string, depth: number): PropMark => ({
  node: el(name),
  lines: [[[0, 0, depth], [0, 1, depth]]],
  hides: (lines: readonly Segment[]) => lines.flat().every(([, , z]) => z < depth),
  isBeside: (lines: readonly Segment[]) => lines.flat().every(([x]) => x >= 1),
});

describe('props among the parts of a body', () => {
  const BODY = [mark('far', -1), mark('near', 1)];

  test('each comes after what it hides and before the rest', () => {
    expect(namesOf(withProps([prop('block', 0)], BODY))).toEqual(['far', 'block', 'near']);
    expect(namesOf(withProps([prop('mat', -2)], BODY))).toEqual(['mat', 'far', 'near']);
    expect(namesOf(withProps([prop('wall', 2)], BODY))).toEqual(['far', 'near', 'wall']);
  });

  test('a prop that another one hides comes before that one, whichever is listed first', () => {
    expect(namesOf(withProps([prop('front', 0.5), prop('back', 0.2)], BODY))).toEqual(['far', 'back', 'front', 'near']);
  });

  test('two that hide each other are both painted, once', () => {
    const all = (name: string): PropMark => ({ node: el(name), lines: [[[0, 0, 0], [0, 1, 0]]], hides: () => true, isBeside: () => false });
    expect(namesOf(withProps([all('one'), all('two')], BODY)).sort()).toEqual(['far', 'near', 'one', 'two']);
  });

  test('a hand that reaches forward past a prop goes down with the arm behind it, and another thing beside the prop does not', () => {
    const bone = (name: string, from: Segment[0], to: Segment[1]): Mark => ({ node: el(name), lines: [[from, to]] });
    const arm = [bone('hand', [1.5, 0, 0], [2, 0, 1]), bone('forearm', [1, 0, -1], [1.5, 0, 0]), bone('upper-arm', [0, 0, -1], [1, 0, -1])];
    expect(namesOf(withProps([prop('blanket', 0)], [...arm, bone('foot', [1.2, 0, 1], [1.2, 1, 1])]))).toEqual(['hand', 'forearm', 'upper-arm', 'blanket', 'foot']);
  });
});
