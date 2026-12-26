/** The words that go across a page: the heading and the description, the title of a section, the footer. */
import { BOLD, type FontFace, REGULAR } from './font.js';
import { BODY_PRINT, depthOf, type PrintedText, SMALLEST_PRINT } from './sheet-text.js';
import { fitText, type TextBlock } from './text.js';
import { measureText } from './text-width.js';

/** Where a band stands on its page, and how high it may become. */
export interface BandRoom {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly maxHeight: number;
  /** The length of one millimetre of print. All sizes below are in millimetres of print. */
  readonly print: number;
}

export interface Band {
  readonly texts: readonly PrintedText[];
  readonly height: number;
}

interface Sizes {
  readonly face: FontFace;
  readonly size: number;
  readonly minSize: number;
}

/** As large as it should be, on as many lines as it needs. */
const setBand = (text: string, { face, size, minSize }: Sizes, { width, maxHeight, print }: BandRoom): TextBlock =>
  fitText([text], { face, size: size * print, minSize: minSize * print, width, height: maxHeight, maxHeight });

const HEADING: Sizes = { face: BOLD, size: 6.5, minSize: BODY_PRINT };
const DESCRIPTION: Sizes = { face: REGULAR, size: BODY_PRINT, minSize: SMALLEST_PRINT };

const HEADING_BASELINE = 6;
const DESCRIPTION_STEP = 6.2;
const HEADER_FOOT = 4.5;

/** The least height of a header, so that a page with a short one does not begin crowded. */
const HEADER_HEIGHT = 16;

/** The heading takes this share of the height at most, so a description always has room. */
const HEADING_SHARE = 0.5;

/** The name of a sheet and what it is about. */
export const headerBand = (heading: string, description: string, room: BandRoom): Band => {
  const { x, y, maxHeight, print } = room;
  const title = setBand(heading, HEADING, { ...room, maxHeight: maxHeight * HEADING_SHARE });
  const titleEnd = HEADING_BASELINE * print + depthOf(title);
  const top: PrintedText = { block: title, at: [x, y + HEADING_BASELINE * print], tone: 'color', anchor: 'start' };

  const left = maxHeight - titleEnd - (DESCRIPTION_STEP + HEADER_FOOT) * print;
  const about = setBand(description, DESCRIPTION, { ...room, maxHeight: left });
  if (about.lines.length === 0) return { texts: [top], height: Math.max(HEADER_HEIGHT * print, titleEnd + HEADER_FOOT * print) };

  const aboutStart = titleEnd + DESCRIPTION_STEP * print;
  return {
    texts: [top, { block: about, at: [x, y + aboutStart], tone: 'muted', anchor: 'start' }],
    height: Math.max(HEADER_HEIGHT * print, aboutStart + depthOf(about) + HEADER_FOOT * print),
  };
};

const SECTION: Sizes = { face: BOLD, size: 4.2, minSize: SMALLEST_PRINT };
const SECTION_BASELINE = 5.76;
const SECTION_FOOT = 2.24;

/** Between two texts that share a line. */
const APART = 4;

/** The name of a section, and at the right end of its line how often it is practised. Its height ends at the line below it. */
export const sectionBand = (name: string, repeat: number, room: BandRoom): Band => {
  const { x, y, width, print } = room;
  const baseline = y + SECTION_BASELINE * print;
  const times = repeat === 1 ? '' : `×\u00a0${repeat}`;
  const taken = times === '' ? 0 : measureText(times, SECTION.face, SECTION.size * print) + APART * print;
  const title = setBand(name, SECTION, { ...room, width: width - taken });
  const texts: PrintedText[] = [
    { block: title, at: [x, baseline], tone: 'color', anchor: 'start' },
    { block: setBand(times, SECTION, room), at: [x + width, baseline], tone: 'color', anchor: 'end' },
  ];
  return {
    texts: texts.filter(({ block }) => block.lines.length > 0),
    height: (SECTION_BASELINE + SECTION_FOOT) * print + depthOf(title),
  };
};

const FOOTER: Sizes = { face: REGULAR, size: SMALLEST_PRINT, minSize: SMALLEST_PRINT };

/** The longest page number a footer leaves room for. */
const WIDEST_NUMBER = '9999 / 9999';

const numberRoom = (print: number): number => measureText(WIDEST_NUMBER, FOOTER.face, FOOTER.size * print) + APART * print;

/** The words of the teacher at the bottom of every page. They grow upwards: `y` is the baseline of their last line. */
export const footerWords = (footer: string, room: BandRoom): PrintedText => {
  const block = setBand(footer, FOOTER, { ...room, width: room.width - numberRoom(room.print) });
  return { block, at: [room.x, room.y - depthOf(block)], tone: 'muted', anchor: 'start' };
};

/** At the right end of the last line of the footer. */
export const pageNumber = (page: number, pages: number, room: BandRoom): PrintedText => ({
  block: setBand(`${page} / ${pages}`, FOOTER, room), at: [room.x + room.width, room.y], tone: 'muted', anchor: 'end',
});
