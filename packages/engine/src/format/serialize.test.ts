import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseAuthoredPose, parseAuthoredSheet, parsePose, parseSheet } from './parse.js';
import { poseSchema, type PoseSpecInput } from './schema.js';
import { serializePose, serializeSheet } from './serialize.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';
import { writtenForm } from './written-form.js';

const POSE = `asanakit: 3
kind: pose
id: tree
name: Tree
description: "One leg: the other foot rests high on the thigh, and the arms reach up. A long text stays on its one line, however long it is."
tags: [ standing, hip-opener ]
drishti: nasagra
cues:
  - Root the standing foot
  - Lift the crown
contact: [ toeR ]
expect:
  - { straight: kneeR }
  - { touch: [ toeL, kneeR ], within: 0.1 }
figure:
  root:
    position: [ 0, 0.1, 0 ]
    pitch: 12.5
  joints:
    spine: 10
    thighL: { flex: 40, abduct: 0 }
  aim:
    neck: { elevation: 90 }
    shinL: { azimuth: 90, elevation: -45 }
props:
  - type: mat
  - type: block
    at: ankleR
annotations:
  - type: angle
    at: kneeL
    from: hipJointL
    to: ankleL
muscles:
  engaged: [ quadriceps ]
camera: side
`;

const SHEET = `asanakit: 3
kind: sheet
id: monday
name: Monday
print:
  paper: letter
  show:
    cues: true
sections:
  - name: Arriving
    steps:
      - { pose: tree, breath: inhale, count: 5, side: both, note: "Slowly, then rest" }
      - { pose: tree }
  - name: Empty
    steps: []
poses:
  - id: tree
    name: Tree
    figure:
      aim:
        shinL: { elevation: -90 }
`;

const bare = (more: Partial<PoseSpecInput> = {}): PoseSpecInput => ({ asanakit: 3, kind: 'pose', id: 'p', name: 'P', ...more });
const BARE = 'asanakit: 3\nkind: pose\nid: p\nname: P\n';
const pitched = (pitch: number): string => serializePose(bare({ figure: { root: { pitch } } }));

/** The document with the keys of every map turned around. */
const reversed = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(reversed);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).reverse().map(([key, inner]) => [key, reversed(inner)]));
};

describe('the text of a document', () => {
  it('is the canonical text again after reading it', () => {
    expect(serializePose(parsePose(POSE))).toBe(POSE);
    expect(serializeSheet(parseSheet(SHEET))).toBe(SHEET);
  });

  it('does not depend on the order the keys were given in', () => {
    expect(serializePose(reversed(parsePose(POSE)) as PoseSpecInput)).toBe(POSE);
    expect(serializeSheet(reversed(parseSheet(SHEET)) as SheetSpecInput)).toBe(SHEET);
  });

  it('is written for every kind of prop, annotation and camera', () => {
    const pose = bare({
      camera: { azimuth: 30, roll: -5 },
      props: [
        { type: 'ground', width: 2 }, { type: 'mat', yaw: 90 }, { type: 'block', at: 'handTipL', height: 0.2 },
        { type: 'strap', from: 'toeL', to: 'handTipL' }, { type: 'wall', yaw: 90 },
        { type: 'bolster', at: [0, -0.2] }, { type: 'chair', seatHeight: 0.3 }, { type: 'blanket', y: 0.25 },
      ],
      annotations: [
        { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL', label: '90' }, { type: 'line', from: 'toeL', to: 'headTop', dashed: false },
        { type: 'plumb', at: 'headTop' }, { type: 'arrow', from: 'chest', to: 'headTop', curve: -0.2 },
        { type: 'label', at: 'waist', text: 'Long waist', offset: [0, 0.1] }, { type: 'point', at: 'chest', color: '#c00' },
      ],
    });
    expect(parseAuthoredPose(serializePose(pose))).toEqual(pose);
  });

  it('repeats an object that occurs twice instead of pointing at it', () => {
    const step = { pose: 'tree', count: 5 };
    const text = serializeSheet({ asanakit: 3, kind: 'sheet', id: 's', name: 'S', sections: [{ name: 'A', steps: [step, step] }] });
    expect(text.match(/- \{ pose: tree, count: 5 \}/g)).toHaveLength(2);
  });

  it('writes a pose that is not finished, as an editor holds it', () => {
    expect(serializePose(bare({ name: '' }))).toBe('asanakit: 3\nkind: pose\nid: p\nname: ""\n');
  });
});

describe('defaults', () => {
  it('are not written, however they were given', () => {
    expect(serializePose(bare())).toBe(BARE);
    expect(serializePose(parsePose(BARE))).toBe(BARE);
    expect(serializePose(bare({
      camera: 'front', tags: [], muscles: { engaged: [] },
      figure: { grounded: true, root: { position: [0, 0, 0], yaw: -0, scale: 1 }, joints: {} },
    }))).toBe(BARE);
  });

  it('are left out only where leaving them out means the same', () => {
    const pose = bare({
      camera: { azimuth: 0 },
      figure: { grounded: false, joints: { shinL: 0 }, aim: { head: { azimuth: 0, elevation: 0 } } },
    });
    expect(parsePose(serializePose(pose))).toEqual(parsePose(JSON.stringify(pose)));
    expect(serializePose(pose)).toContain('head: { elevation: 0 }');
    expect(serializePose(pose)).toContain('shinL: 0');
  });
});

describe('numbers', () => {
  it.each([
    [0.1 + 0.2, '0.3'],
    [12.3456789, '12.345679'],
    [-45.5, '-45.5'],
    [0.000001, '0.000001'],
  ])('%d is written as %s', (value, text) => {
    expect(pitched(value)).toContain(`pitch: ${text}\n`);
    expect(pitched(parsePose(pitched(value)).figure.root.pitch)).toBe(pitched(value));
  });

  // Only the limit of a claim may be so large. JavaScript would write it with an exponent.
  it('a very large number is written with all its digits', () => {
    const text = serializePose(bare({ expect: [{ apart: ['toeL', 'toeR'], atLeast: 1e21 }] }));
    expect(text).toContain('atLeast: 1000000000000000000000');
    expect(serializePose(parsePose(text))).toBe(text);
  });

  it('what rounds to zero is zero, without a sign', () => {
    expect(serializePose(bare({ figure: { joints: { shinL: -1e-9 } } }))).toContain('shinL: 0\n');
    expect(pitched(-1e-9)).toBe(BARE);
  });
});

interface NumberField {
  readonly path: string;
  readonly schema: z.ZodNumber;
}

/** Every number a document may hold, with the place it stands at. */
const numbersIn = (schema: z.core.$ZodType, path: string): NumberField[] => {
  const { def } = (schema as z.core.$ZodTypes)._zod;
  switch (def.type) {
    case 'number': return [{ path, schema: schema as z.ZodNumber }];
    case 'object': return Object.entries(def.shape).flatMap(([key, field]) => numbersIn(field, `${path}.${key}`));
    case 'array': return numbersIn(def.element, `${path}.*`);
    case 'tuple': return def.items.flatMap((item, index) => numbersIn(item, `${path}.${index}`));
    case 'union': return def.options.flatMap((option, index) => numbersIn(option, `${path}|${index}`));
    case 'optional':
    case 'default':
    case 'prefault': return numbersIn(def.innerType, path);
    default: return [];
  }
};

const NUMBERS = [...numbersIn(poseSchema, 'pose'), ...numbersIn(sheetSchema, 'sheet')];
const STEPS = [0, 1e-12, 1e-9, 4e-7, 5e-7, 6e-7, 1e-6, 1.4e-6, 1e-4, 1e-3];
const near = (limit: number): number[] => STEPS.flatMap((step) => [limit - step, limit + step]);

describe('what can be read can be read again after writing', () => {
  it('every number, around every limit it has and around zero', () => {
    expect(NUMBERS.length).toBeGreaterThan(50);
    const lost = NUMBERS.flatMap(({ path, schema }) => {
      const limits = [0, schema.minValue ?? 0, schema.maxValue ?? 0].filter(Number.isFinite);
      return limits.flatMap(near)
        .filter((value) => schema.safeParse(value).success && !schema.safeParse(writtenForm(schema, value)).success)
        .map((value) => `${path}: ${value}`);
    });
    expect(lost).toEqual([]);
  });

  it.each([90, -90])('a direction around the pole at %d, with and without an azimuth', (pole) => {
    const poses = near(pole).flatMap((elevation) => [0, 1e-9, 30, -360].map((azimuth) =>
      JSON.stringify(bare({ figure: { aim: { upperArmL: { azimuth, elevation } } } }))));
    const readable = poses.filter((text) => {
      try { return parsePose(text) !== undefined; } catch { return false; }
    });
    expect(readable.length).toBeGreaterThan(near(pole).length);
    for (const text of readable) expect(() => parsePose(serializePose(parsePose(text))), text).not.toThrow();
  });

  it('refuses an azimuth so near the pole that the file would say the pole itself', () => {
    const aimed = (elevation: number): string =>
      JSON.stringify(bare({ figure: { aim: { upperArmL: { azimuth: 30, elevation } } } }));
    expect(() => parsePose(aimed(89.9999999))).toThrow('points straight up');
    expect(() => parsePose(aimed(-89.9999999))).toThrow('points straight down');
    expect(() => parsePose(aimed(89.999999))).not.toThrow();
  });

  it('refuses a size too small to be meant', () => {
    expect(() => parsePose(JSON.stringify(bare({ figure: { root: { scale: 1e-5 } } })))).toThrow('figure.root.scale (line 1): this must be a number from 0.0001 to 10, not 0.00001');
    expect(() => parsePose(JSON.stringify(bare({ props: [{ type: 'mat', width: 1e-7 }] })))).toThrow('props.0.width (line 1): this must be a number from 0.0001 to 14, not 1e-7');
  });
});

describe('words', () => {
  it.each([
    'yes', 'null', '~', 'true', '12', '1e3', '0x10', '- a', 'a: b', 'a #b', '# a', '[a', '{a', '"a"', "it's", '&a', '*a', '!a', '%a', '@a',
    ' padded ', 'tab\there', 'one\ntwo', 'one\n\n  two\n', '\n', '  \n', ' \n\n', 'win\r\ndows', '---', '...', '<<', '?\n-', 'Śvānāsana', '🧘', '\u2028', '\u0085', ', a',
    `long ${'word '.repeat(60)}\n${'word '.repeat(60)}`,
  ])('%j comes back as it was', (words) => {
    const pose = bare({ name: words, description: words, tags: [words], cues: [words, words] });
    const text = serializePose(pose);
    expect(parseAuthoredPose(text)).toEqual(pose);
    const sheet: SheetSpecInput = { asanakit: 3, kind: 'sheet', id: 's', name: words, sections: [{ name: words, steps: [{ pose: 'p', note: words }] }], poses: [{ id: 'p' }] };
    expect(parseAuthoredSheet(serializeSheet(sheet))).toEqual(sheet);
  });
});

describe('what the format does not know', () => {
  it('is an error that says where, never a silent loss', () => {
    expect(() => serializePose({ ...bare(), drishtii: 'nasagra' } as PoseSpecInput)).toThrow('drishtii: the format has no such key');
    const figure = { aim: { tail: { elevation: 1 } } } as unknown as PoseSpecInput['figure'];
    expect(() => serializePose(bare({ figure }))).toThrow('figure.aim.tail: the format has no such key');
    const props = [{ type: 'mat', colour: 'red' }] as unknown as PoseSpecInput['props'];
    expect(() => serializePose(bare({ props }))).toThrow('props.0.colour: the format has no such key');
  });

  it('is an error for a value, too', () => {
    expect(() => pitched(Number.NaN)).toThrow('figure.root.pitch: cannot write NaN');
    expect(() => serializePose(bare({ props: [{ type: 'boat' }] as unknown as PoseSpecInput['props'] }))).toThrow('props.0: cannot write');
    expect(() => serializePose({ asanakit: 3, kind: 'pose', id: 'p' } as PoseSpecInput)).toThrow('name: cannot write undefined');
  });
});

describe('the authored document', () => {
  it('has what the file says and no defaults', () => {
    expect(parseAuthoredPose(`${BARE}tags: []\ncamera: side\n`)).toEqual({ ...bare(), camera: 'side' });
    expect(parseAuthoredSheet(SHEET)).toMatchObject({ print: { show: { cues: true } }, sections: [{}, { name: 'Empty', steps: [] }] });
  });

  it('is checked like any other', () => {
    expect(() => parseAuthoredPose('asanakit: 1', 'old.pose.yaml')).toThrow('old.pose.yaml');
  });
});

it('a schema of a kind the writer has no rule for is an error, so a new field cannot be written wrongly', () => {
  expect(() => writtenForm(z.object({ when: z.date() }), { when: new Date(0) })).toThrow('when: no rule for writing a schema of type "date"');
});
