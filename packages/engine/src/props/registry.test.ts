import { describe, expect, test } from 'vitest';
import { blankPose, defaultProp, reduce } from '../edit/index.js';
import { completePose, propSchema, type Prop } from '../format/index.js';
import { renderSvg } from '../render/index.js';
import { solvePose } from '../solve.js';
import { isFlat } from './flat.js';
import { propShapes } from './registry.js';

/** Read from the schema, so a new prop type is tested without being listed here. */
const TYPES = propSchema.options.map((option) => option.shape.type.value);

const pictureWith = (props: readonly Prop[]): string =>
  renderSvg(completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [...props] }));

const SKELETON = solvePose(completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T' }));

describe('every prop type of the format', () => {
  test('is a module, except the three that E5-12 turns into one', () => {
    expect(TYPES.filter((type) => isFlat(defaultProp(type)))).toEqual(['ground', 'strap', 'wall']);
  });

  test.each(TYPES)('%s is drawn', (type) => {
    expect(pictureWith([defaultProp(type)])).toContain(`data-prop="${type}"`);
  });

  test.each(TYPES)('%s widens the picture when it reaches beyond the figure', (type) => {
    const big: Partial<Record<Prop['type'], object>> = {
      ground: { width: 9 },
      mat: { width: 9 },
      block: { width: 9 },
      strap: { sag: 9 },
      wall: { x: 9 },
      bolster: { length: 9, yaw: 90 },
      chair: { width: 9 },
      blanket: { width: 9 },
    };
    const inked = (props: readonly Prop[]): string | undefined =>
      /data-bone="thighL"[^>]* d="([^"]+)"/.exec(pictureWith(props))?.[1];
    const prop = propSchema.parse({ ...defaultProp(type), ...big[type] });
    expect(inked([prop])).toBeDefined();
    // The whole picture has to hold the prop, so the figure gets smaller.
    expect(inked([prop])).not.toBe(inked([]));
  });

  test.each(TYPES)('%s has a shape for the picture and one for the 3D model, unless it is flat', (type) => {
    const prop = defaultProp(type);
    if (isFlat(prop)) return;
    const { drawn, solid } = propShapes(prop, SKELETON);
    expect(drawn.length).toBeGreaterThan(0);
    expect(solid.length).toBeGreaterThan(0);
  });

  test.each(TYPES)('%s can be added, mirrored and taken away by the editor', (type) => {
    const added = reduce(blankPose(), { type: 'set-props', props: [defaultProp(type)] });
    const mirrored = completePose(reduce(added, { type: 'mirror' }));
    expect(mirrored.props.map((prop) => prop.type)).toEqual([type]);
    expect(renderSvg(mirrored)).toContain(`data-prop="${type}"`);
    expect(reduce(added, { type: 'set-props', props: [] }).props).toEqual([]);
  });
});
