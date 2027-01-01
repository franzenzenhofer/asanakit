import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, field, firstChange, LAPTOP, open, openForEachTest, openOnSmallDevice, page, PHONE, said, store, title,
} from '../../../tests/browser/builder-tab.js';
import { box, collectionText, downloaded, editCollection, itemsAre, nameIs, names, namesAre, openCollection, row, tick } from '../../../tests/browser/collection-tab.js';
import { libraryHash, poseText, variationText } from '../../../tests/store-documents.js';

openForEachTest();

const COURSE = collectionText('course', 'Course', ['pose tree', 'pose palm', 'pose crow']);

const three = async (): Promise<void> => {
  for (const [id, name] of [['tree', 'Tree'], ['palm', 'Palm'], ['crow', 'Crow']] as const) await add(poseText(id, name));
};
const dialog = (): Locator => page.getByRole('dialog');
const tab = (name: string): Locator => page.getByRole('tab', { name, exact: true });

const drop = (text: string): Promise<void> => page.evaluate((given) => {
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File([given], 'course.asanakit.yaml'));
  document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
}, text);

const file = (...texts: readonly string[]): string => texts.join('---\n');

const importFile = async (text: string): Promise<void> => {
  await open('#/my-work');
  await title('My work').waitFor();
  await open('#/import');
  await title('Import').waitFor();
  await drop(text);
};

describe('a collection', () => {
  it('is made, named and filled, and arrives complete on an empty device as one file', async () => {
    await add(bareSheet('monday', 'Monday'));
    await add(bareSheet('friday', 'Friday'));
    await add(variationText('low', 'Low mountain', { base: 'tadasana', hash: await libraryHash('tadasana') }));
    await open('#/my-work');
    await tab('Collections').click();
    await page.getByText('You have no collections yet.').waitFor();
    await button('New collection').click();
    await field('Name of this collection').waitFor();
    await page.waitForFunction(() => document.activeElement instanceof HTMLInputElement);
    await page.keyboard.type('Tuesday course');
    await page.keyboard.press('Enter');
    await title('Tuesday course').waitFor();
    await page.getByText('Nothing is in it yet.').waitFor();
    await button('Add sheets and asanas').click();
    await tick('Friday');
    await tick('Monday');
    await dialog().getByRole('tab', { name: 'Asanas' }).click();
    await tick('Low mountain');
    await dialog().getByRole('button', { name: 'Done' }).click();
    await dialog().waitFor({ state: 'detached' });
    await namesAre('Friday', 'Monday', 'Low mountain');
    await button('Done').click();
    await page.waitForFunction(() => !location.hash.endsWith('/edit'));
    await page.getByText('2 sheets, 1 asana', { exact: true }).waitFor();
    await button('Share').click();
    await dialog().getByText('2 sheets, 1 asana').waitFor();
    const { name, text } = await downloaded();
    expect(name).toBe('Tuesday course.asanakit.yaml');
    const known = new Map((await store.list()).objects.map(({ id, hash }) => [id, hash]));

    await openOnSmallDevice(50_000_000);
    expect((await store.list()).objects).toEqual([]);
    await importFile(text);
    await title('Tuesday course').waitFor();
    await button('Import').click();
    await said('4 added.');
    const { objects } = await store.list();
    expect(objects.map(({ id, hash }) => [id, hash]).sort()).toEqual([...known].sort());
    await page.getByRole('link', { name: 'Tuesday course' }).click();
    await namesAre('Friday', 'Monday', 'Low mountain');
    await page.getByText('Shared with you', { exact: true }).waitFor();
    expect(await page.getByText('Not on this device').count()).toBe(0);
  });

  it('is changed by undo and redo, keeps every step in the store, and is in My work with what it holds', async () => {
    await three();
    await add(COURSE);
    await openCollection('course', 'Course');
    await button('Edit').click();
    await button('Rename').click();
    await field('Name of this collection').fill('Retreat');
    await button('Close name').click();
    await title('Retreat').waitFor();
    await button('Undo').click();
    await title('Course').waitFor();
    await button('Redo').click();
    await title('Retreat').waitFor();
    await nameIs('course', 'Retreat');
    await page.reload();
    await title('Retreat').waitFor();
    await open('#/my-work');
    await tab('Collections').click();
    await page.locator('.object-row', { hasText: 'Retreat' }).getByText('3 asanas').waitFor();
    await tab('Sheets').click();
    await page.getByRole('searchbox').fill('retreat');
    await button('Show 1 collection').click();
    await page.getByRole('link', { name: 'Retreat' }).click();
    await title('Retreat').waitFor();
  });

  it('holds what the Library has too, once, and a second tap takes it out', async () => {
    await add(collectionText('course', 'Course', []));
    await editCollection('course', 'Course');
    await button('Add sheets and asanas').click();
    await page.getByRole('searchbox').fill('hatha');
    await tick('Hatha Beginner Flow');
    await dialog().getByRole('tab', { name: 'Asanas' }).click();
    await page.getByRole('searchbox').fill('tadasana');
    const mountain = dialog().locator('.object-row', { hasText: 'Mountain' }).first().locator('.check-row');
    await mountain.click();
    await itemsAre('course', 'hatha-beginner tadasana');
    await mountain.click();
    await itemsAre('course', 'hatha-beginner');
    await page.keyboard.press('Escape');
    await dialog().waitFor({ state: 'detached' });
    await row('Hatha Beginner Flow').getByText('Library').waitFor();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/collection/course/edit');
    await page.getByRole('link', { name: 'Hatha Beginner Flow' }).click();
    await title('Hatha Beginner Flow').waitFor();
  });
});

describe('the order of a collection', () => {
  const drag = async (name: string): Promise<readonly [number, number]> => {
    const grip = await row(name).locator('.grip').boundingBox();
    if (grip === null) throw new Error(`"${name}" has no grip`);
    return [grip.x + grip.width / 2, grip.y + grip.height / 2];
  };
  const edges = async (name: string): Promise<{ readonly top: number; readonly bottom: number }> => {
    const box = await row(name).boundingBox();
    if (box === null) throw new Error(`"${name}" is not shown`);
    return { top: box.y + 5, bottom: box.y + box.height - 5 };
  };

  it('is changed with the keyboard alone', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    await button('Select').focus();
    await page.keyboard.press('Enter');
    await box('Crow').focus();
    await page.keyboard.press('Space');
    await button('Move up').focus();
    await page.keyboard.press('Enter');
    await namesAre('Tree', 'Crow', 'Palm');
    await page.keyboard.press('Enter');
    await namesAre('Crow', 'Tree', 'Palm');
    await page.getByRole('status').filter({ hasText: 'Crow is now 1 of 3' }).waitFor({ state: 'attached' });
    // At the top the button does nothing, and keeps the focus.
    await page.keyboard.press('Enter');
    expect(await names()).toEqual(['Crow', 'Tree', 'Palm']);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Move up');
    await itemsAre('course', 'crow tree palm');
    await button('Undo').click();
    await itemsAre('course', 'tree crow palm');
  });

  it('is changed by dragging with a mouse, and shows where the row lands before it does', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    const [x, y] = await drag('Tree');
    const { bottom } = await edges('Crow');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, bottom, { steps: 5 });
    await page.locator('[data-drop]').waitFor();
    expect(await names()).toEqual(['Tree', 'Palm', 'Crow']);
    await page.mouse.up();
    await namesAre('Palm', 'Crow', 'Tree');
    expect(await page.locator('[data-drop]').count()).toBe(0);
    await itemsAre('course', 'palm crow tree');
  });

  it('stays when a drag is given up with Escape, or ends where it began', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    const [x, y] = await drag('Tree');
    const { bottom } = await edges('Crow');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, bottom, { steps: 5 });
    await page.locator('[data-drop]').waitFor();
    await page.keyboard.press('Escape');
    expect(await page.locator('[data-drop]').count()).toBe(0);
    await page.mouse.up();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 10, { steps: 2 });
    await page.mouse.up();
    expect(await names()).toEqual(['Tree', 'Palm', 'Crow']);
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('is changed with a finger, and the page does not scroll under it', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    const [x, y] = await drag('Crow');
    const { top } = await edges('Tree');
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (const next of [y - 20, (y + top) / 2, top]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: next }] });
    await page.locator('[data-drop]').waitFor();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await namesAre('Crow', 'Tree', 'Palm');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  it('can be changed over more rows than the window shows: the page scrolls while the finger waits at its edge', async () => {
    const ids = Array.from({ length: 20 }, (_, index) => `a${index}`);
    for (const id of ids) await add(poseText(id, `Asana ${id}`));
    await add(collectionText('long', 'Long', ids.map((id) => `pose ${id}`)));
    await editCollection('long', 'Long');
    await page.locator('.grip').nth(19).waitFor();
    const [x, y] = await drag('Asana a0');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, PHONE.height - 5, { steps: 5 });
    await page.waitForFunction(() => window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1);
    await page.mouse.up();
    await itemsAre('long', [...ids.slice(1), 'a0'].join(' '));
  });
});

describe('what a collection holds', () => {
  it('is taken out without being deleted', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    await button('Select').click();
    await tick('Tree');
    await tick('Palm');
    await button('Remove').click();
    await namesAre('Crow');
    await itemsAre('course', 'crow');
    expect((await store.list()).objects).toHaveLength(4);
    await said("'Tree' and 'Palm' are taken out of this collection, and not deleted.");
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await namesAre('Tree', 'Palm', 'Crow');
  });

  it('keeps its place while it is in Recently deleted, and is back there when it is restored', async () => {
    await three();
    await add(COURSE);
    await editCollection('course', 'Course');
    const palm = await store.read('pose', 'palm');
    if (palm === undefined) throw new Error('no palm');
    await store.change([{ do: 'remove', was: palm }]);
    await row('Palm').getByText('In Recently deleted').waitFor();
    expect(await names()).toEqual(['Tree', 'Palm', 'Crow']);
    await row('Palm').getByRole('button', { name: 'Restore' }).click();
    await page.getByRole('link', { name: 'Palm' }).waitFor();
    expect(await names()).toEqual(['Tree', 'Palm', 'Crow']);
    expect(await store.deleted()).toEqual([]);
  });

  it('stays in My work when the collection is deleted, and the collection comes back whole', async () => {
    await three();
    await add(COURSE);
    await open('#/my-work');
    await tab('Collections').click();
    await button('Select').click();
    await tick('Course');
    await button('Delete').click();
    await said('Course is in Recently deleted. What was in it stays in My work.');
    expect((await store.list()).objects).toHaveLength(3);
    await button('Undo').click();
    await itemsAre('course', 'tree palm crow');
  });

  it('is named when this device does not have it, and the file goes without it', async () => {
    await add(poseText('tree', 'Tree'));
    await add(COURSE);
    await openCollection('course', 'Course');
    await row('palm').getByText('Not on this device').waitFor();
    await button('Share').click();
    await dialog().getByText("'palm' and 'crow' are deleted or not on this device, so the file goes without them.").waitFor();
    expect((await downloaded()).text).not.toContain('id: palm');
  });
});

describe('a collection that came', () => {
  it('names the copy where both versions are kept, and is known when it comes again', async () => {
    await add(poseText('tree', 'Tree', 48));
    await importFile(file(COURSE, poseText('tree', 'Tree'), poseText('palm', 'Palm'), poseText('crow', 'Crow')));
    await button('Import').click();
    await said('3 added, 1 kept beside another version.');
    const copy = (await store.list()).objects.find(({ name }) => name === 'Tree (received)');
    await itemsAre('course', `${copy?.id} palm crow`);
    await button('Import something else').click();
    await title('Import').waitFor();
    await drop(file(COURSE, poseText('tree', 'Tree', 48), poseText('palm', 'Palm'), poseText('crow', 'Crow')));
    await page.getByText('You have a newer version of this collection in My work.').waitFor();
    await page.getByText('Nothing to import.').waitFor();
  });

  it('says that a drawing is missing when its file has another one with that name, and never opens that', async () => {
    const pinned = COURSE.replace('id: tree', `id: tree, hash: "sha256:${'0'.repeat(64)}"`);
    await importFile(file(pinned, poseText('tree', 'Tree'), poseText('palm', 'Palm'), poseText('crow', 'Crow')));
    await said("The collection means another version of 'Tree' than the one in this file, and that is missing.");
    await button('Import').click();
    await said('4 added.');
    await openCollection('course', 'Course');
    await namesAre('tree', 'Palm', 'Crow');
    await row('tree').getByText('Asana. Not on this device in the version that is meant').waitFor();
    expect(await row('tree').getByRole('link').count()).toBe(0);
  });

  it('stays as it came, and the first change with Edit makes a copy', async () => {
    await three();
    await add(COURSE, 'received');
    await openCollection('course', 'Course');
    await namesAre('Tree', 'Palm', 'Crow');
    expect(await button('Select').count()).toBe(0);
    expect(await page.locator('.grip').count()).toBe(0);
    await button('Edit').click();
    await firstChange().waitFor();
    await namesAre('Tree', 'Palm', 'Crow');
    await button('Back').click();
    await page.waitForFunction(() => location.hash === '#/collection/course');
    expect((await store.list()).objects).toHaveLength(4);
    await button('Edit').click();
    await button('Select').click();
    await tick('Palm');
    await button('Remove').click();
    await page.getByRole('link', { name: 'From Course' }).waitFor();
    expect(await firstChange().count()).toBe(0);
    await page.getByRole('main').locator('.toolbar').getByRole('button', { name: 'Done' }).click();
    await page.waitForFunction(() => /^#\/collection\/course-[a-z2-9]{5}$/.test(location.hash));
    await namesAre('Tree', 'Crow');
    const { objects } = await store.list();
    expect(objects.filter(({ kind }) => kind === 'collection').map(({ origin }) => origin).sort()).toEqual(['made-here', 'received']);
    expect((await store.read('collection', 'course'))?.text).toBe(COURSE);
  });

  it('is not stored in part when there is no room for all of it', async () => {
    await openOnSmallDevice(400_000);
    const long = Array.from({ length: 60_000 }, (_, n) => (n * 7919).toString(36)).join(' ');
    const big = (id: string): string => `${poseText(id, id)}description: "${long}"\n`;
    await page.evaluate(() => { location.hash = '#/import'; });
    await title('Import').waitFor();
    await drop(file(COURSE, big('tree'), big('palm'), big('crow')));
    await button('Import').click();
    await said('This device has no room left for Studio, so nothing was changed.');
    expect((await store.list()).objects).toEqual([]);
  });

  it('and was changed in both places says what is different', async () => {
    await three();
    await add(COURSE);
    const theirs = collectionText('course', 'Retreat', ['pose crow', 'pose tree', 'sheet monday']);
    await importFile(file(theirs, poseText('tree', 'Tree'), poseText('crow', 'Crow'), bareSheet('monday', 'Monday')));
    for (const words of ["The name is 'Retreat' and not 'Course'", 'Added: 1 sheet', 'Missing: 1 asana', 'The order is another one']) {
      await page.getByText(words).waitFor();
    }
  });
});

it('goes on in a copy when another tab has changed the collection meanwhile', async () => {
  await three();
  const course = await add(COURSE);
  await editCollection('course', 'Course');
  await namesAre('Tree', 'Palm', 'Crow');
  await store.change([{ do: 'replace', was: course, text: COURSE.replace('name: Course', 'name: Elsewhere'), origin: 'made-here' }]);
  await button('Rename').click();
  await field('Name of this collection').fill('Mine');
  await button('Close name').click();
  await said("'Course' was changed in another tab. Your work goes on here in a collection of its own, 'Mine (copy)'.");
  await page.waitForFunction(() => location.hash !== '#/collection/course/edit');
  expect((await store.read('collection', 'course'))?.name).toBe('Elsewhere');
});

it('an address of nothing says so', async () => {
  await open('#/collection/nowhere');
  await page.getByText('This collection is not on this device.').waitFor();
  await page.getByRole('link', { name: 'Look in Recently deleted' }).waitFor();
});

it.each([PHONE, LAPTOP])('fits a window of $width, and every command is large enough for a finger', async (window) => {
  await page.setViewportSize(window);
  await three();
  await add(COURSE);
  const fits = async (): Promise<void> => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const heights = await page.locator(':is(main, dialog[open]) :is(button, label, .grip)').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  };
  await editCollection('course', 'Course');
  await namesAre('Tree', 'Palm', 'Crow');
  await fits();
  await button('Select').click();
  await tick('Tree');
  await fits();
  await page.locator('.collection-line').getByRole('button', { name: 'Done' }).click();
  await button('Add sheets and asanas').click();
  await dialog().getByRole('checkbox').first().waitFor();
  await fits();
});
