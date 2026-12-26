/** What axe finds on the page that is open. */
import axe from 'axe-core';
import type { Page } from 'playwright';
import type { Exception, Finding } from './state.js';

/** WCAG 2.2 A and AA, and what axe calls best practice. */
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

export const findWithAxe = async (page: Page, exceptions: readonly Exception[] = []): Promise<readonly Finding[]> => {
  await page.evaluate(axe.source);
  return page.evaluate(async ({ rules, all }) => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: rules, elementRef: true });
    return violations.flatMap(({ id, help, nodes }) => nodes.map(({ html, element, failureSummary = '' }) => ({
      rule: id,
      at: html.slice(0, 200),
      why: `${help}. ${failureSummary}`,
      exception: all.find((one) => one.rule === id && element?.matches(one.element)),
    })));
  }, { rules: RULES, all: exceptions });
};
