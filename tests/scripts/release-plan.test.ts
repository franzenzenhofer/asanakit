import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { closeUnreleased, entryOf, UNRELEASED } from '../../scripts/changelog.js';
import { lockstepVersion, planText, readPackages, standing, type Release } from '../../scripts/release-plan.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

const CHANGELOG = `# Changelog

## Unreleased

- A new camera.

## 0.6.0 (2026-07-13, never published)

- The Studio.

## 0.5.0 - 2026-07-12

- The mat.
`;

describe('the changelog', () => {
  it('gives the entry of a version', () => {
    expect(entryOf(CHANGELOG, '0.5.0')).toBe('- The mat.');
    expect(entryOf(CHANGELOG, UNRELEASED)).toBe('- A new camera.');
  });

  it('refuses a version without a dated entry, and an entry without text', () => {
    expect(() => entryOf(CHANGELOG, '1.0.0')).toThrow(/CHANGELOG\.md has no entry for 1\.0\.0/);
    expect(() => entryOf(CHANGELOG, '0.6.0')).toThrow(/no entry for 0\.6\.0/);
    expect(() => entryOf('## Unreleased\n\n## 0.5.0 - 2026-07-12\n', UNRELEASED)).toThrow(/says nothing/);
  });

  it('turns what is unreleased into the entry of a version and leaves an empty place for the next', () => {
    const closed = closeUnreleased(CHANGELOG, '1.0.0', '2027-01-02');
    expect(entryOf(closed, '1.0.0')).toBe('- A new camera.');
    expect(() => entryOf(closed, UNRELEASED)).toThrow(/says nothing/);
    expect(closed.replace('## Unreleased\n\n## 1.0.0 - 2027-01-02', '## Unreleased')).toBe(CHANGELOG);
  });

  it('of this repository has a dated entry for every version that was on npm before 1.0', async () => {
    const changelog = await readFile(join(root, 'CHANGELOG.md'), 'utf8');
    for (const version of ['0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.5.0']) expect(entryOf(changelog, version)).not.toBe('');
    expect(changelog).toMatch(/^## Unreleased$/m);
  });
});

describe('lockstep', () => {
  const engine = { name: 'engine', version: '1.0.0' };

  it('is one version for all packages, and exactly that one where they need each other', () => {
    const cli = { name: 'cli', version: '1.0.0', dependencies: { engine: '1.0.0', yaml: '^2.0.0' } };
    expect(lockstepVersion([engine, cli])).toBe('1.0.0');
  });

  it('is refused when one package stayed behind', () => {
    expect(() => lockstepVersion([engine, { name: 'cli', version: '0.9.0' }])).toThrow(/engine 1\.0\.0, cli 0\.9\.0/);
  });

  it('is refused when a package needs an old or a loose version of another one', () => {
    for (const range of ['0.9.0', '^1.0.0', '*']) {
      const cli = { name: 'cli', version: '1.0.0', dependencies: { engine: range } };
      expect(() => lockstepVersion([engine, cli])).toThrow(/cli needs engine/);
    }
  });

  it('holds for the packages of this repository', () => {
    const packages = readPackages(root);
    expect(packages).toHaveLength(6);
    expect(lockstepVersion(packages)).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

const FRESH: Release = {
  version: '1.0.0',
  commit: 'abc',
  isTip: true,
  packages: ['cli', 'engine', 'three'],
  missing: ['engine', 'three', 'cli'],
  tag: 'absent',
  changes: '- A new camera.',
};

describe('where a release stands', () => {
  it('may start when neither npm nor origin knows the version', () => {
    expect(standing(FRESH)).toMatch(/new/);
  });

  it('goes on when an earlier run from the same commit broke off, and says what is there', () => {
    expect(standing({ ...FRESH, tag: 'here', missing: ['three', 'cli'] })).toMatch(/broke off.*On npm: engine\. Missing: three, cli/);
    expect(standing({ ...FRESH, tag: 'here' })).toMatch(/broke off.*On npm: nothing/);
  });

  it('goes on from its own commit, also when main has moved on', () => {
    expect(standing({ ...FRESH, tag: 'here', isTip: false, missing: ['cli'] })).toMatch(/broke off.*Missing: cli/);
  });

  it('is sent back to the commit with the tag, with exactly what to type', () => {
    expect(() => standing({ ...FRESH, tag: 'on main', missing: ['cli'] })).toThrow(
      'On npm: engine, three. Missing: cli. Finish it from that commit: git fetch origin tag v1.0.0 && git switch --detach v1.0.0 && npm ci && npm run release -- --publish 1.0.0',
    );
  });

  it('starts from the last commit of main as long as nothing is on npm', () => {
    expect(() => standing({ ...FRESH, tag: 'here', isTip: false })).toThrow('`git push origin --delete v1.0.0 && git switch main && git pull`, then release again');
    expect(() => standing({ ...FRESH, tag: 'on main' })).toThrow(/git push origin --delete v1\.0\.0/);
  });

  it('is refused when everything is out', () => {
    expect(() => standing({ ...FRESH, tag: 'here', missing: [] })).toThrow(/1\.0\.0 is released/);
    expect(() => standing({ ...FRESH, tag: 'elsewhere', missing: [] })).toThrow(/1\.0\.0 is released/);
  });

  it('is refused when the rest would come from another commit than the first packages', () => {
    expect(() => standing({ ...FRESH, tag: 'elsewhere', missing: ['cli'] })).toThrow(/another commit.*release:version -- patch/);
    expect(() => standing({ ...FRESH, tag: 'absent', missing: ['cli'] })).toThrow(/no tag.*release:version -- patch/);
  });

  it('is refused when an old tag is in the way, and says how to take it off', () => {
    expect(() => standing({ ...FRESH, tag: 'elsewhere' })).toThrow(/git push origin --delete v1\.0\.0/);
  });
});

describe('the printed plan', () => {
  it('names the gates, then the tag, then the check of the npm pages, then the packages, those first that others need', () => {
    const text = planText(FRESH);
    const gates = ['npm run check:links\n', 'npm run verify', 'npm run check:packages'];
    const parts = [...gates, 'refs/tags/v1.0.0', 'changeset publish', 'check:links -- --published', '1. engine', '2. three', '3. cli', '- A new camera.'];
    const places = parts.map((part) => text.indexOf(part));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it('does not set the tag a second time', () => {
    expect(planText({ ...FRESH, tag: 'here' })).not.toContain('refs/tags');
  });
});
