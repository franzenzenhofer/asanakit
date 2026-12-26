/**
 * What a drawing command writes, decided before it reads or draws anything. Nothing here touches a disk.
 * An option that would change nothing in the file is an error: whoever gave it expects to see it.
 */
import { extname } from 'node:path';

const FIGURE_OPTIONS = [
  '--style', '--width', '--height', '--camera', '--settle', '--left-color', '--right-color', '--joints', '--caption',
  '--gaze', '--breath', '--muscles', '--no-muscles', '--background',
] as const;

/** Every kind of output: what it is called in an error, the formats it comes in, and the options that change it. */
const OUTPUTS = {
  picture: {
    name: 'a picture of one pose',
    formats: ['svg', 'png', 'pdf'],
    options: ['--out', '--lib', ...FIGURE_OPTIONS, '--title'],
  },
  posePage: {
    name: 'a page with the 3D viewer',
    formats: ['html'],
    options: ['--out', '--lib', '--style', '--camera', '--settle'],
  },
  contactSheet: {
    name: 'a contact sheet',
    formats: ['svg', 'png', 'pdf'],
    options: ['--out', '--lib', ...FIGURE_OPTIONS, '--columns', '--sheet', '--all', '--sheet-title', '--numbered'],
  },
  strip: {
    name: 'a strip of frames',
    formats: ['svg', 'png'],
    options: ['--out', '--lib', ...FIGURE_OPTIONS, '--frames'],
  },
  sheetFile: {
    name: 'the pages of a sheet file (--spec)',
    formats: ['svg', 'png', 'pdf', 'html'],
    // The file says how its pages look. What it has a word for in `print`, an option can say in its place for this print.
    options: ['--out', '--lib', '--spec', '--paper', '--style', '--columns', '--pages', '--settle'],
  },
} as const;

export type OutputKind = keyof typeof OUTPUTS;

export type OutputFormat = (typeof OUTPUTS)[OutputKind]['formats'][number];

/** The options that work on the finished picture, so they hang on the format alone. */
const FORMAT_OPTIONS: Record<OutputFormat, readonly string[]> = {
  svg: [],
  png: ['--scale'],
  pdf: [],
  html: [],
};

export interface OutputPlan {
  readonly kind: OutputKind;
  readonly format: OutputFormat;
}

/** The format a file name asks for by its extension, in any case of letters. */
export const formatOfFile = <F extends string>(path: string, formats: readonly F[]): F => {
  const name = extname(path).slice(1);
  const format = formats.find((known) => known === name.toLowerCase());
  if (format !== undefined) return format;
  throw new Error(`--out ${path}: ${name === '' ? 'the file has no extension' : `"${name}" is not a format of this command`}. Allowed: ${formats.join(', ')}`);
};

/** What an option is for: every kind of output and every format it changes. */
const purposeOf = (option: string): string => {
  const kinds = Object.values(OUTPUTS).filter(({ options }) => (options as readonly string[]).includes(option)).map(({ name }) => name);
  const formats = Object.entries(FORMAT_OPTIONS).filter(([, options]) => options.includes(option)).map(([format]) => `a .${format} file`);
  return [...kinds, ...formats].join(', ');
};

/** One sentence for all options that are for the same things. */
const purposesOf = (options: readonly string[]): string =>
  [...new Set(options.map(purposeOf))]
    .map((purpose) => {
      const alike = options.filter((option) => purposeOf(option) === purpose);
      return `${alike.join(', ')} ${alike.length === 1 ? 'is' : 'are'} for ${purpose}.`;
    })
    .join(' ');

/** The plan for one kind of output, or an error that names every given option it has no use for. */
const planFor = (kind: OutputKind, format: OutputFormat, given: readonly string[]): OutputPlan => {
  const { name, options } = OUTPUTS[kind];
  const useful: readonly string[] = [...options, ...FORMAT_OPTIONS[format]];
  const useless = given.filter((option) => !useful.includes(option));
  if (useless.length === 0) return { kind, format };
  throw new Error(`${useless.join(', ')}: no effect on ${name} as ${format}. Options that have one: ${useful.join(', ')}. ${purposesOf(useless)}`);
};

export const planRender = (out: string, given: readonly string[]): OutputPlan => {
  const format = formatOfFile(out, [...OUTPUTS.picture.formats, ...OUTPUTS.posePage.formats]);
  return planFor(format === 'html' ? 'posePage' : 'picture', format, given);
};

/** The options that say which poses to draw, as a help text writes them. */
const SOURCES = { '--all': '--all', '--sheet': '--sheet <id>', '--spec': '--spec <file>' } as const;

type Source = keyof typeof SOURCES;

/** What the output can be made of. Each source says which poses to draw, so a second one would be passed over. */
const checkOneSource = (refs: readonly string[], given: readonly string[], offered: readonly Source[]): void => {
  const sources = [
    ...(refs.length === 0 ? [] : [`the poses ${refs.join(' ')}`]),
    ...offered.filter((option) => given.includes(option)),
  ];
  if (sources.length === 0) throw new Error(`Nothing to render: pass pose ids or ${offered.map((option) => SOURCES[option]).join(' or ')}`);
  if (sources.length > 1) throw new Error(`The poses come from one of these, not from several: ${sources.join(', ')}`);
};

export const planSheet = (out: string, refs: readonly string[], given: readonly string[]): OutputPlan => {
  checkOneSource(refs, given, ['--all', '--sheet', '--spec']);
  const kind = given.includes('--spec') ? 'sheetFile' : 'contactSheet';
  return planFor(kind, formatOfFile<OutputFormat>(out, OUTPUTS[kind].formats), given);
};

export const planStrip = (out: string, given: readonly string[]): OutputPlan =>
  planFor('strip', formatOfFile(out, OUTPUTS.strip.formats), given);

/** The pages with the viewer have one format, and every option they offer has its effect: only names and sources can be wrong. */
export const planViewer = (out: string | undefined): void => {
  if (out !== undefined) formatOfFile(out, ['html']);
};

export const planShowcase = (out: string, refs: readonly string[], given: readonly string[]): void => {
  formatOfFile(out, ['html']);
  checkOneSource(refs, given, ['--all', '--sheet']);
};

/** Which one of how many files, counted from 0. */
export interface Place {
  readonly index: number;
  readonly count: number;
}

/** Counts from 1, with leading zeros, so that a folder lists the files in their order. */
const numberAt = ({ index, count }: Place): string => String(index + 1).padStart(String(count).length, '0');

/** The file of one page. A single page gets the name as it was given. */
export const pagePath = (out: string, place: Place): string => {
  if (place.count === 1) return out;
  const extension = extname(out);
  return `${out.slice(0, -extension.length)}-${numberAt(place)}${extension}`;
};
