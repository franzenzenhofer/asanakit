import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { unusedClasses } from './unused-classes.js';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));

const textsOf = (pattern: string): string[] =>
  globSync(pattern, { cwd: SOURCE }).filter((name) => !name.includes('.test.')).map((name) => readFileSync(join(SOURCE, name), 'utf8'));

/** What the Studio said before, and has no place for any more. */
const GONE = ['Add to sheet', 'Swap this one in', 'Update them', 'useLongPress'];

describe('the Studio has nothing that nobody uses', () => {
  it('no class without a look, and no look without a class', () => {
    expect(unusedClasses({ styles: textsOf('**/*.css'), scripts: textsOf('**/*.{ts,tsx}') })).toEqual({ nobodyNames: [], noLook: [] });
  });

  it('and none of the words of what is gone', () => {
    const source = textsOf('**/*.{ts,tsx,css,html}').join('\n');
    expect(GONE.filter((words) => source.includes(words))).toEqual([]);
  });
});

describe('a planted class is found', () => {
  it('that has a look and is on nothing', () => {
    expect(unusedClasses({ styles: ['.card { top: 0 } .card > .left-over { top: 0 }'], scripts: ['const a = <p class="card" />;'] }))
      .toEqual({ nobodyNames: ['left-over'], noLook: [] });
  });

  it('that is on an element and has no look, also in a template and in a choice', () => {
    expect(unusedClasses({ styles: [], scripts: ['const a = <p class={`one ${isBig ? "two" : "three"}`} />;'] }).noLook).toEqual(['one', 'three', 'two']);
  });
});

it('a class that is put together counts for each variant of its block, and for no other', () => {
  const scripts = ['const a = <p class={`button button-${kind}`} />;'];
  expect(unusedClasses({ styles: ['.button, .button-link, .button-loud { top: 0 }'], scripts })).toEqual({ nobodyNames: ['button-loud'], noLook: [] });
});
