/** What axe finds on the page that is open. */
import axe from 'axe-core';
import type { Page } from 'playwright';
import type { Exception, Finding } from './state.js';

/** WCAG 2.2 A and AA, and what axe calls best practice. */
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

export const findWithAxe = async (page: Page, exceptions: readonly Exception[] = []): Promise<readonly Finding[]> => {
  await page.evaluate(axe.source);
  return page.evaluate(async ({ rules, all }) => {
    const { run } = (window as unknown as { axe: typeof axe }).axe;
    const { violations } = await run(document, { runOnly: rules, elementRef: true });
    // What lies half under a bar at this place of the page is no small target: it counts when it is one in the middle of the window, too.
    const isSmallInView = async (element: Element | undefined): Promise<boolean> => {
      const from = window.scrollY;
      element?.scrollIntoView({ block: 'center', behavior: 'instant' });
      const again = await run(document, { runOnly: ['target-size'], elementRef: true });
      window.scrollTo({ top: from, behavior: 'instant' });
      return again.violations.some(({ nodes }) => nodes.some((node) => node.element === element));
    };
    const small = violations.find(({ id }) => id === 'target-size');
    for (const node of [...small?.nodes ?? []]) if (!await isSmallInView(node.element)) small?.nodes.splice(small.nodes.indexOf(node), 1);
    return violations.flatMap(({ id, help, nodes }) => nodes.map(({ html, element, failureSummary = '' }) => ({
      rule: id,
      at: html.slice(0, 200),
      why: `${help}. ${failureSummary}`,
      exception: all.find((one) => one.rule === id && element?.matches(one.element)),
    })));
  }, { rules: RULES, all: exceptions });
};
