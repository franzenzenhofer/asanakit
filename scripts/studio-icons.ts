/**
 * The icons of the Studio: from Lucide, and a few of our own on its grid of 24 units.
 *
 *   npm run studio:icons     write apps/studio/src/ui/icon-shapes.ts
 *
 * This command is the only thing that writes that file; tests/scripts/studio-icons.test.ts writes it again and compares. So the
 * Studio carries the few icons it uses and nothing else of Lucide.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ICON_FILE = fileURLToPath(new URL('../apps/studio/src/ui/icon-shapes.ts', import.meta.url));

/** An element of SVG with its attributes. */
type Shape = readonly [tag: string, attributes: Readonly<Record<string, string>>];

/** Our name, which says what the icon is for, and the name in Lucide. */
const FROM_LUCIDE = {
  home: 'house',
  settings: 'settings',
  back: 'chevron-left',
  forward: 'chevron-right',
  up: 'chevron-up',
  down: 'chevron-down',
  close: 'x',
  plus: 'plus',
  minus: 'minus',
  check: 'check',
  search: 'search',
  share: 'share',
  'add-home': 'square-plus',
  grip: 'equal',
  delete: 'trash',
  notice: 'triangle-exclamation-point',
  edit: 'pencil',
  muscles: 'biceps-flexed',
  cube: 'box',
  mirror: 'carets-to-axis-dashed-vertical',
} as const;

/** Three lines with a sign before the third. The sign is 9px where the icon is 26px. */
const LIST: readonly Shape[] = [
  ['circle', { cx: '6', cy: '4', r: '1.5', class: 'icon-dot' }],
  ['circle', { cx: '6', cy: '9.5', r: '1.5', class: 'icon-dot' }],
  ['path', { d: 'M11 4h10.5M11 9.5h10.5M15 18h6.5' }],
];

/** What Lucide lacks. Behind is somebody from the back: a filled head, and the spine. Asanas is Warrior II on a ground line, from the points of the engine. */
const OWN: Readonly<Record<string, readonly Shape[]>> = {
  asanas: [
    ['path', { class: 'icon-bold', d: 'M1.5 7.6L9.7 7.6L11.9 7.6L14.1 7.7L22.3 7.7M11.9 7.6L12 13.6M12 13.6L10.4 13.8L5 13.8L5 19.3M12 13.6L13.5 13.4L18 16.3L22.5 19.2' }],
    ['circle', { cx: '11.9', cy: '4.8', r: '2', class: 'icon-dot' }],
    ['path', { d: 'M2.5 21.6h19' }],
  ],
  behind: [
    ['circle', { cx: '12', cy: '6.5', r: '4', class: 'icon-dot' }],
    ['path', { d: 'M4 21v-2.2c0-4 3.2-6.1 8-6.1s8 2.1 8 6.1V21M12 16v5' }],
  ],
  save: [...LIST, ['path', { class: 'icon-bold', d: 'M6 13.85v8.3M1.85 18h8.3' }]],
  saved: [...LIST, ['path', { class: 'icon-bold', d: 'M1.85 18.6l3 3.1 5.3-7.1' }]],
};

const nodes = JSON.parse(
  readFileSync(createRequire(new URL('../apps/studio/package.json', import.meta.url)).resolve('lucide-static/icon-nodes.json'), 'utf8'),
) as Readonly<Record<string, readonly Shape[]>>;

/** A circle of radius 1 is meant as a dot. Drawn with a thin line it would show a hole. */
const filled = ([tag, attributes]: Shape): Shape => (tag === 'circle' && attributes['r'] === '1' ? [tag, { ...attributes, class: 'icon-dot' }] : [tag, attributes]);

const lucide = (name: string): readonly Shape[] => {
  const shapes = nodes[name];
  if (shapes === undefined) throw new Error(`Lucide has no icon "${name}"`);
  return shapes.map(filled);
};

export const iconSource = (): string => {
  const all = { ...Object.fromEntries(Object.entries(FROM_LUCIDE).map(([name, theirs]) => [name, lucide(theirs)])), ...OWN };
  const lines = Object.entries(all).map(([name, shapes]) => `  ${JSON.stringify(name)}: ${JSON.stringify(shapes)},`);
  return `// Written by \`npm run studio:icons\`. Do not edit. From Lucide (ISC, https://lucide.dev/license), but for ${Object.keys(OWN).join(' and ')}.

/** Elements of SVG in a square of 24 units, each with its attributes. */
export const ICON_SHAPES = {
${lines.join('\n')}
} as const;
`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(ICON_FILE, iconSource());
  console.log(`wrote ${ICON_FILE}`);
}
