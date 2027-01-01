import type { Locator } from 'playwright';
import { describe, expect, it, vi } from 'vitest';
import { add, button, LAPTOP, open, openChoose, openForEachTest, page, PHONE, store, title } from '../../../tests/browser/builder-tab.js';
import { bundledText, libraryHash, poseOf, poseText } from '../../../tests/store-documents.js';
import type { Origin, StoredObject } from '../../store/record.js';

openForEachTest();

const WARRIOR = 'virabhadrasana-b';

/** Variations of Warrior II, each with another arm or leg. */
const addWarrior = async (id: string, { name, joints, origin = 'made-here' }: { readonly name: string; readonly joints: string; readonly origin?: Origin }): Promise<StoredObject> => add(
  `asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\nextends:\n  id: ${WARRIOR}\n  hash: ${await libraryHash(WARRIOR)}\nfigure:\n  joints:\n    ${joints}\n`, origin,
);
const addShort = (): Promise<StoredObject> => addWarrior('short', { name: 'Short stance', joints: 'shinR: 0' });
const addSoft = (): Promise<StoredObject> => addWarrior('soft', { name: 'Soft arms', joints: 'forearmL: 60', origin: 'received' });

const row = (): Locator => page.locator('.choose-variations');
const variation = (name: string): Locator => row().getByRole('button', { name });
const picture = (): Promise<string> => page.locator('.editor-stage .figure-drawing svg').innerHTML();
const textOf = async (id: string): Promise<string | undefined> => (await store.read('pose', id))?.text;
const isPressed = (what: Locator): Promise<string | null> => what.getAttribute('aria-pressed');

/** What the copy says that the first change of an asana of the Library has made. */
const copyText = async (): Promise<string | undefined> => (await store.list()).objects.find(({ origin, id }) => origin === 'made-here' && id.startsWith('warrior'))?.text;

describe('ready variations', () => {
  it('are the original and the others, each with its picture, and the one that is shown is marked', async () => {
    await addShort();
    await addSoft();
    await open('#/asana/short/edit');
    await openChoose();
    await variation('Soft arms').waitFor();
    expect(await row().getByRole('button').evaluateAll((all) => all.map((one) => [...one.querySelectorAll('.picture-name, .picture-note')].map(({ textContent }) => textContent))))
      .toEqual([['Warrior II', 'Original'], ['Reverse Warrior'], ['Soft arms', 'Shared with you']]);
    await expect.poll(() => row().locator('.figure-drawing > svg').count()).toBe(3);
    expect(await isPressed(variation('Warrior II'))).toBe('false');
  });

  it('are taken with one tap, and Undo gives back the text letter by letter', async () => {
    const { text } = await addShort();
    await addSoft();
    await open('#/asana/short/edit');
    await openChoose();
    const before = await picture();
    await variation('Soft arms').click();
    await expect.poll(picture).not.toBe(before);
    expect(await isPressed(variation('Soft arms'))).toBe('true');
    await title('Short stance').waitFor();
    await expect.poll(() => textOf('short')).toContain('forearmL: 60');
    expect(await textOf('short')).not.toContain('shinR');
    await variation('Soft arms').click();
    await button('Undo').click();
    await expect.poll(picture).toBe(before);
    await expect.poll(() => textOf('short')).toBe(text);
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('of an asana of the Library begin with that one, and the first tap makes a copy', async () => {
    await addSoft();
    await open(`#/asana/${WARRIOR}/edit`);
    await openChoose();
    await variation('Soft arms').waitFor();
    expect(await isPressed(variation('Warrior II'))).toBe('true');
    await variation('Soft arms').click();
    await page.waitForFunction((id) => !location.hash.includes(`/${id}/`), WARRIOR);
    await expect.poll(copyText).toContain('forearmL: 60');
    await variation('Warrior II').click();
    await expect.poll(copyText).not.toContain('figure');
    expect(await isPressed(variation('Warrior II'))).toBe('true');
  });

  it('have no place when an asana stands alone', async () => {
    await add(poseText('own', 'Own'));
    await open('#/asana/own/edit');
    await openChoose();
    await button('Mirror left and right').waitFor();
    expect(await row().count()).toBe(0);
  });

  it.each([{ width: 390, height: 700 }, PHONE, LAPTOP])('show a whole picture below the tabs at %o', async (size) => {
    await page.setViewportSize(size);
    // The body check has nothing to say about it. A message would take room of its own.
    await open(`#/asana/${WARRIOR}/edit`);
    await openChoose();
    await vi.waitFor(async () => {
      const box = await variation('Warrior II').locator('.figure-drawing').boundingBox();
      expect((box?.y ?? Infinity) + (box?.height ?? 0)).toBeLessThanOrEqual(size.height);
    }, { timeout: 10_000 });
  });
});

describe('mirror', () => {
  const mirror = (): Locator => button('Mirror left and right');

  it('changes the sides with one tap and says which one it is, and the second tap changes them back', async () => {
    const { shows } = poseOf(bundledText(WARRIOR));
    const otherSide = shows === 'left' ? 'right' : 'left';
    await addShort();
    await open('#/asana/short/edit');
    await openChoose();
    await page.getByText(`This is the ${shows ?? 'missing'} side.`).waitFor();
    const before = await picture();
    await mirror().click();
    await page.getByText(`This is the ${otherSide} side.`).waitFor();
    expect(await picture()).not.toBe(before);
    await expect.poll(() => textOf('short')).toContain(`shows: ${otherSide}`);
    await mirror().click();
    await expect.poll(picture).toBe(before);
    await expect.poll(() => textOf('short')).not.toContain('shows');
  });

  it('does nothing to an asana that is alike on both sides, and says why', async () => {
    await open('#/asana/tadasana/edit');
    await openChoose();
    await page.getByText('Left and right are alike in this asana.').waitFor();
    expect(await mirror().getAttribute('aria-disabled')).toBe('true');
    await mirror().click({ force: true });
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });
});
