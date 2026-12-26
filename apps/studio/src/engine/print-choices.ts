/** What a teacher chooses for the paper, as changes of the sheet. */
import { ORIENTATIONS, PAPER_IDS, STYLE_IDS, STYLE_NAMES, parseAuthoredSheet, serializeSheet, type SheetSpec, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import type { Source } from './work.js';

/** A sheet with every asana whole, so that it can be laid out. */
export type PrintedSheet = SheetSpec;

type Print = SheetSpec['print'];
type Shown = Print['show'];

export interface PrintEdit extends Partial<Omit<Print, 'show'>> {
  readonly show?: Partial<Shown>;
  /** Empty for none. */
  readonly footer?: string;
}

/** The sheet with this choice. It serves the sheet as it is written and the complete one, and adds nothing that was not chosen. */
export const withPrint = <Sheet extends SheetSpecInput>(sheet: Sheet, { footer = sheet.footer, show, ...print }: PrintEdit): Sheet => {
  const rest = { ...sheet };
  delete rest.footer;
  const shown = show === undefined ? {} : { show: { ...sheet.print?.show, ...show } };
  return { ...rest, ...(footer ? { footer } : {}), print: { ...sheet.print, ...print, ...shown } };
};

/** The text of a sheet with the choices that were made for one print. They stand in no other text, because nobody stored them. */
export const printedSource = (source: Source, { print, footer = '' }: PrintedSheet): Source =>
  ({ ...source, text: serializeSheet(withPrint(parseAuthoredSheet(source.text), { ...print, footer })) });

interface Offer<Value extends string = string> {
  readonly value: Value;
  readonly label: string;
}

const PAPER_NAMES: Readonly<Record<Print['paper'], string>> = { a4: 'A4', letter: 'Letter' };
const ORIENTATION_NAMES: Readonly<Record<Print['orientation'], string>> = { portrait: 'Portrait', landscape: 'Landscape' };

const offers = <Value extends string>(values: readonly Value[], names: Readonly<Record<Value, string>>): readonly Offer<Value>[] =>
  values.map((value) => ({ value, label: names[value] }));

export const PAPER_CHOICES = offers(PAPER_IDS, PAPER_NAMES);
export const ORIENTATION_CHOICES = offers(ORIENTATIONS, ORIENTATION_NAMES);
export const STYLE_CHOICES = offers(STYLE_IDS, STYLE_NAMES);

const FREE = 'free';

/** One of the values of `fitChoices`. */
export const fitOf = (columns: Print['columns']): string => (typeof columns === 'number' ? FREE : String(columns.pages));

/** `found` is how many stand in a row now, so that Free begins with the page that is seen. */
export const columnsFor = (fit: string, found: number): Print['columns'] => (fit === FREE ? found : { pages: Number(fit) });

const PAGES: readonly Offer[] = [{ value: '1', label: 'One page' }, { value: '2', label: 'Two pages' }];

/** A sheet from a file may ask for more pages than are offered here. That stays a choice as long as it is the chosen one. */
export const fitChoices = (columns: Print['columns']): readonly Offer[] => {
  const chosen = fitOf(columns);
  const others = [...PAGES, { value: FREE, label: 'Free' }].some(({ value }) => value === chosen) ? [] : [{ value: chosen, label: `${chosen} pages` }];
  return [...PAGES, ...others, { value: FREE, label: 'Free' }];
};

const MOST_IN_A_ROW = 8;

/** The design offers from two on. One in a row can come from a file. */
export const perRowChoices = (inRow: number): readonly Offer[] =>
  Array.from({ length: MOST_IN_A_ROW }, (_, index) => index + 1)
    .filter((count) => count >= Math.min(2, inRow))
    .map((count) => ({ value: String(count), label: String(count) }));

const PRACTICE = ['breath', 'count', 'side'] as const satisfies readonly (keyof Shown)[];

/** "Breaths and sides": one choice for three things that a teacher sees as one. A file can have only some of them. */
export const isPracticeShown = (show: Shown): boolean | 'mixed' => {
  const shown = PRACTICE.filter((name) => show[name]).length;
  return shown === 0 || shown === PRACTICE.length ? shown > 0 : 'mixed';
};

/** What a tap on it does: all three, or none where all are there already. */
export const togglePractice = (show: Shown): Partial<Shown> => {
  const next = isPracticeShown(show) !== true;
  return { breath: next, count: next, side: next };
};
