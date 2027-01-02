/** Whether everything on a page of the Studio has room, at any size of the text and of the window. Axe does not look at that. */
import type { Page } from 'playwright';
import type { Exception, Finding } from './state.js';

/** What is wrong with an element. */
interface Trouble {
  readonly rule: 'two-way-scrolling' | 'cut-off' | 'over-each-other' | 'hidden-focus' | 'no-logo' | 'no-settings';
  readonly element: Element;
  readonly why: string;
}

/** One line of a text, where it is on the screen. */
interface Line {
  readonly element: Element;
  /** The bar, or the part that scrolls by itself, that it is in. One layer passes over another. */
  readonly layer: Element;
  readonly box: DOMRect;
}

const nameOf = (element: Element): string => {
  const words = (element.getAttribute('aria-label') ?? element.textContent).trim().slice(0, 50);
  return `${[element.tagName.toLowerCase(), ...element.classList].join('.')} "${words}"`;
};

/** For somebody who hears the page, or not shown at all. */
const isUnseen = (element: Element): boolean =>
  element.closest('.visually-hidden, .skip:not(:focus-within), [hidden]') !== null || !element.checkVisibility({ visibilityProperty: true });

/** What the design lets scroll sideways: the pages of paper, tabs and strips, and a row of pictures to choose from. */
const mayScroll = (element: Element): boolean => element.matches('.desk, [role="tablist"], [role="radiogroup"], .picture-row');

/**
 * The page behind an open dialog stands still, a ground goes past both edges of the page, whoever types into a field sees the end of
 * a long text, and a card leaves away the figures that have no room in its one line, each of them whole.
 */
const mayCut = (element: Element): boolean => element.matches('html, main, input:not([type="number"]), .card-figures');

const isInScroller = (element: Element | null): boolean =>
  element !== null && (mayScroll(element) || isInScroller(element.parentElement));

const boxesOf = (scope: Element): Element[] =>
  [document.documentElement, ...scope.querySelectorAll('*')].filter((element) => element instanceof HTMLElement && !isUnseen(element));

const cutOrScrolled = (scope: Element): Trouble[] => boxesOf(scope).flatMap((element): Trouble[] => {
  const { overflowX, overflowY } = getComputedStyle(element);
  const [wide, high] = [element.scrollWidth - element.clientWidth, element.scrollHeight - element.clientHeight];
  const cuts = (way: string): boolean => way === 'hidden' || way === 'clip';
  const scrolls = element === document.documentElement || overflowX === 'auto' || overflowX === 'scroll';
  if (scrolls && wide > 1 && !mayScroll(element)) return [{ rule: 'two-way-scrolling', element, why: `${wide} px more than fit` }];
  const isCut = !mayCut(element) && ((cuts(overflowX) && wide > 1) || (cuts(overflowY) && high > 1));
  return isCut ? [{ rule: 'cut-off', element, why: `${wide} px across and ${high} px down more than fit` }] : [];
});

const layerOf = (element: Element, scope: Element): Element => {
  if (element === scope || element.parentElement === null) return scope;
  const { position, overflowY } = getComputedStyle(element);
  const isLayer = position === 'sticky' || position === 'fixed' || overflowY === 'auto' || overflowY === 'scroll';
  return isLayer ? element : layerOf(element.parentElement, scope);
};

/** The part of a box that is seen, when it is inside something that scrolls. */
const seenPart = (element: Element | null, { left, right, top, bottom }: DOMRect): DOMRect => {
  if (element === null || element === document.documentElement) return new DOMRect(left, top, right - left, bottom - top);
  const around = element.getBoundingClientRect();
  const isWhole = getComputedStyle(element).overflowY === 'visible';
  const [first, last] = isWhole ? [top, bottom] : [Math.max(top, around.top), Math.min(bottom, around.bottom)];
  return seenPart(element.parentElement, new DOMRect(left, first, right - left, Math.max(last - first, 0)));
};

/** What is typed into a field has no box of its own, and the words of a drawing belong to the drawing. */
const isWritten = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement && !isUnseen(element) && element.closest('option, textarea') === null;

/** A box of a text is as high as its typeface allows a letter to be, and in a book serif that is more than the line. */
const asLine = (element: Element, { left, top, width, height }: DOMRect): DOMRect => {
  const line = parseFloat(getComputedStyle(element).lineHeight);
  const beyond = Math.max(height - line, 0) || 0;
  return new DOMRect(left, top + beyond / 2, width, height - beyond);
};

const linesOf = (scope: Element): Line[] => {
  const lines: Line[] = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const element = node.parentElement;
    if (node.textContent?.trim() === '' || !isWritten(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const layer = layerOf(element, scope);
    lines.push(...[...range.getClientRects()].map((box) => seenPart(element, asLine(element, box))).filter(({ width, height }) => width >= 1 && height >= 1)
      .map((box) => ({ element, layer, box })));
  }
  return lines;
};

const pastTheEdge = (scope: Element): Trouble[] => linesOf(scope)
  .filter(({ element, box }) => !isInScroller(element) && (box.right > window.innerWidth + 1 || box.left < -1))
  .map(({ element }) => ({ rule: 'cut-off', element, why: 'it goes past the edge of the screen' }));

const overEachOther = (scope: Element): Trouble[] => {
  /** The boxes of two lines of one text may touch. */
  const grace = 4;
  const lines = linesOf(scope).toSorted((one, other) => one.box.top - other.box.top);
  return lines.flatMap((one, index) => {
    const beside = lines.slice(index + 1).filter(({ box }) => box.top < one.box.bottom - grace);
    return beside.filter(({ element, layer, box }) => element !== one.element && layer === one.layer
      && Math.min(one.box.right, box.right) - Math.max(one.box.left, box.left) > grace)
      .map(({ element }): Trouble => ({ rule: 'over-each-other', element, why: `it lies over ${nameOf(one.element)}` }));
  });
};

/** What a select shows of its choice. It cannot wrap, and does not say that something is missing. */
const cutChoices = (scope: Element): Trouble[] => {
  const pen = document.createElement('canvas').getContext('2d');
  if (pen === null) return [];
  return [...scope.querySelectorAll('select')].filter((select) => !isUnseen(select)).flatMap((select): Trouble[] => {
    const { font, paddingLeft, paddingRight } = getComputedStyle(select);
    pen.font = font;
    const room = select.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    const chosen = select.selectedOptions[0]?.textContent ?? '';
    return pen.measureText(chosen).width > room + 1 ? [{ rule: 'cut-off', element: select, why: `'${chosen}' has only ${Math.round(room)} px` }] : [];
  });
};

/** A radio button of a strip is not seen itself: its label is. */
const shownFor = (element: Element): Element => (element.closest('.visually-hidden') === null ? element : element.closest('label') ?? element);

/** Why nobody sees that this has the focus. Undefined when any part of it is seen. */
const whyHidden = (shown: Element): string | undefined => {
  const { left, right, top, bottom } = shown.getBoundingClientRect();
  const [from, to] = [Math.max(top, 0), Math.min(bottom, window.innerHeight)];
  if (to <= from || right <= 0 || left >= window.innerWidth) return 'it is outside the window';
  const across = (Math.max(left, 0) + Math.min(right, window.innerWidth)) / 2;
  const found = [0.1, 0.5, 0.9].map((part) => document.elementFromPoint(across, from + (to - from) * part));
  const isOwn = (one: Element | null): boolean => one !== null && (shown.contains(one) || one.contains(shown));
  return found.some(isOwn) ? undefined : `it lies under ${found.map((one) => (one === null ? 'nothing' : nameOf(one))).join(' and ')}`;
};

/** Two pictures: the first one is when the page moves what has just got the focus out from under a bar. */
const nextPicture = (): Promise<unknown> => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });

const hiddenFocus = async (scope: Element): Promise<Trouble[]> => {
  const before = document.activeElement;
  const stops = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';
  const troubles: Trouble[] = [];
  for (const element of scope.querySelectorAll<HTMLElement>(stops)) {
    if (!element.checkVisibility({ visibilityProperty: true }) || element.closest('[inert]') !== null) continue;
    element.focus();
    const shown = shownFor(element);
    if (whyHidden(shown) !== undefined) await nextPicture();
    const why = whyHidden(shown);
    if (why !== undefined) troubles.push({ rule: 'hidden-focus', element: shown, why });
  }
  if (before instanceof HTMLElement) before.focus();
  return troubles;
};

/** From the top of the page, below the word that a new version is ready, or of the dialog, which does not scroll with the page behind it. */
const fromTop = (scope: Element, { top }: DOMRect): number => top - (scope.querySelector(':scope .shell') ?? scope).getBoundingClientRect().top;

/** From this width on the logo stands at the left: `--bp-laptop`. */
const LAPTOP_FROM = 900;

const isInTheMiddle = ({ left, right }: DOMRect, { left: from, right: to }: DOMRect): boolean => Math.abs(left + right - from - to) < 4;

/** The logo stands at the top of every screen, also of a dialog, and leads Home: in the middle on a phone, and at the left on a laptop. */
const withoutLogo = (scope: Element): Trouble[] => {
  // A few choices over a page are no screen: the bar of the page is behind them.
  if (scope.matches('.bottom-sheet')) return [];
  const logo = [...scope.querySelectorAll('.top-bar > .logo')].find((one) => one.textContent.trim() === 'asanakit' && one.getAttribute('href') === '#/home' && !isUnseen(one));
  if (logo === undefined) return [{ rule: 'no-logo', element: scope, why: 'there is none' }];
  const box = logo.getBoundingClientRect();
  const top = fromTop(scope, box);
  const bar = logo.parentElement?.getBoundingClientRect() ?? box;
  const isInPlace = top < 120 && (innerWidth < LAPTOP_FROM ? isInTheMiddle(box, bar) : box.left < 60);
  return isInPlace ? [] : [{ rule: 'no-logo', element: logo, why: `it is at ${Math.round(box.left)}, ${Math.round(top)}` }];
};

/** The icon for the settings stands at the top right of every screen. */
const withoutSettings = (scope: Element): Trouble[] => {
  if (scope.matches('.bottom-sheet')) return [];
  const icon = scope.querySelector('.top-bar > .settings-link[href="#/settings"]');
  if (icon === null || isUnseen(icon)) return [{ rule: 'no-settings', element: scope, why: 'there is none' }];
  const box = icon.getBoundingClientRect();
  const top = fromTop(scope, box);
  const isAtCorner = box.right > document.documentElement.clientWidth - 60 && top < 120;
  return isAtCorner ? [] : [{ rule: 'no-settings', element: icon, why: `it ends at ${Math.round(box.right)}, ${Math.round(top)}` }];
};

/** Only the uppermost dialog can be used while it is open. */
const lookForRoom = async (exceptions: readonly Exception[]): Promise<Finding[]> => {
  const scope = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
  const troubles = [...[cutOrScrolled, pastTheEdge, overEachOther, cutChoices, withoutLogo, withoutSettings].flatMap((look) => look(scope)), ...await hiddenFocus(scope)];
  const findings = troubles.map(({ rule, element, why }): [string, Finding] => [`${rule} ${nameOf(element)}`, {
    rule, at: nameOf(element), why, exception: exceptions.find((one) => one.rule === rule && element.matches(one.element)),
  }]);
  // A text of five lines is one finding.
  return [...new Map(findings).values()];
};

/** The page knows none of these functions, so it gets them as text, by the names that they call each other. */
const sourceOf = (parts: Readonly<Record<string, unknown>>): string =>
  Object.entries(parts).map(([name, part]) => `const ${name} = ${String(part)};`).join('\n');

const ROOM_SOURCE = sourceOf({
  nameOf, isUnseen, mayScroll, mayCut, isInScroller, boxesOf, cutOrScrolled, layerOf, seenPart, isWritten, asLine, linesOf, pastTheEdge, overEachOther, cutChoices, fromTop, withoutLogo, withoutSettings, shownFor, whyHidden, nextPicture, hiddenFocus, lookForRoom,
});

export const findNoRoom = async (page: Page, exceptions: readonly Exception[] = []): Promise<readonly Finding[]> => {
  // So that the browser takes what gets the focus now for the way of a keyboard.
  await page.keyboard.press('Shift');
  return page.evaluate<Finding[]>(`(() => { ${ROOM_SOURCE}\nreturn lookForRoom(${JSON.stringify(exceptions)}); })()`);
};

/** What has the focus, and what keeps somebody from seeing that. */
export interface Stop {
  readonly name: string;
  readonly trouble?: string | undefined;
}

/** A field with buttons at both ends has one ring around all of it. */
const hasRing = (shown: Element): boolean => [shown, shown.closest('.stepper-field')].some((one) => one !== null
  && [getComputedStyle(one), getComputedStyle(one, '::after')].some(({ outlineStyle, outlineWidth }) => outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2));

const lookAtFocus = async (): Promise<Stop | null> => {
  const element = document.activeElement;
  if (element === null || element === document.body) return null;
  const shown = shownFor(element);
  if (whyHidden(shown) !== undefined) await nextPicture();
  return { name: nameOf(element), trouble: hasRing(shown) ? whyHidden(shown) : 'it has no ring' };
};

const FOCUS_SOURCE = sourceOf({ nameOf, shownFor, whyHidden, nextPicture, hasRing, lookAtFocus });

/** For a walk with the Tab key. Null when nothing has the focus. */
export const findFocus = (page: Page): Promise<Stop | null> => page.evaluate<Stop | null>(`(() => { ${FOCUS_SOURCE}\nreturn lookAtFocus(); })()`);
