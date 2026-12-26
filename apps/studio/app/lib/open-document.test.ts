import { describe, expect, it } from 'vitest';
import { contentHash, serializePose, serializeSheet } from '@franzenzenhofer/asanakit-engine';
import type { SharedLink } from './open-document.js';
import { encodeShare } from './share.js';
import { memoryKV } from '../state/kv.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose, recordingKV, storedPose, storedSheet } from '../../tests/stored.js';

const linkTo = async (kind: SharedLink['kind'], text: string): Promise<SharedLink> => ({ kind, data: await encodeShare(text) });

/** A link to a sheet that only names its library pose, with this hash. */
const pinned = (hash: `sha256:${string}`): Promise<SharedLink> =>
  linkTo('sheet', serializeSheet({ ...storedSheet('monday', 'Monday').spec, poses: [{ id: 'tadasana', hash }] }));

/** What a person reads who opens the link, after making sure that it changed nothing: not on screen, and not in storage. */
const refusal = async (link: SharedLink): Promise<string> => {
  const { kv, writes } = recordingKV();
  const page = await openPage(kv);
  const before = [page.pose.value, page.sheet.value];
  const opened = await page.openLink(link);
  page.flush();
  expect([page.pose.value, page.sheet.value]).toEqual(before);
  expect(writes).toEqual([]);
  if ('page' in opened) throw new Error(`the link opened the page "${opened.page}"`);
  return opened.message;
};

describe('a share link of the present format', () => {
  it('opens a pose in the editor', async () => {
    const page = await openPage(memoryKV());
    expect(await page.openLink(await linkTo('pose', storedPose('theirs', 'Theirs', 40).yaml))).toEqual({ page: 'editor' });
    expect(page.pose.value).toMatchObject({ name: 'Theirs', figure: { joints: { shinL: 40 } } });
  });

  it('opens a sheet, and puts in the library poses that it only names', async () => {
    const page = await openPage(memoryKV());
    expect(await page.openLink(await pinned(await contentHash(libraryPose('tadasana'))))).toEqual({ page: 'sheet' });
    expect(page.buildPreview(page.sheet.value, [])).toMatchObject({ errors: [], spec: { name: 'Monday' } });
  });
});

describe('a share link that cannot be opened', () => {
  it('says that an earlier asanakit made it, in the same words for every such document', async () => {
    const old = 'asanakit: 2\nid: old\nname: Old\n';
    const withOldPose = { ...storedSheet('s', 'S').spec, poses: [{ asanakit: 2, id: 'tadasana', name: 'Old' }] };
    const links = [
      await linkTo('pose', old), await linkTo('pose', 'asanakit: 1\nflavour: true\n'),
      await linkTo('sheet', `${old}sections: []\n`), await linkTo('sheet', JSON.stringify(withOldPose)),
    ];
    for (const link of links) {
      expect(await refusal(link)).toBe(
        'This link was made with an earlier version of asanakit and cannot be opened here. Nothing on this device was changed. '
        + 'Ask the person who sent it for a new link.',
      );
    }
  });

  it('asks to load the app again when a newer asanakit made it', async () => {
    expect(await refusal(await linkTo('pose', 'asanakit: 4\nkind: pose\n'))).toBe(
      'This link was made with a newer version of asanakit than the one that is open. Nothing on this device was changed. '
      + 'Close the app, then open the link again.',
    );
  });

  it('tells that a library pose has changed since the link was made', async () => {
    expect(await refusal(await pinned(await contentHash(libraryPose('balasana'))))).toBe(
      'This link names poses of the library that have changed or are gone since it was made, so it would not show what was meant. '
      + 'Nothing on this device was changed. Ask the person who sent it to download the sheet as YAML and send you that file: it has every pose in it.',
    );
  });

  it('says so when it is damaged, wherever the damage is', async () => {
    const whole = await linkTo('pose', serializePose(libraryPose('tadasana')));
    const links: readonly SharedLink[] = [
      { ...whole, data: whole.data.slice(0, 100) }, { ...whole, data: '' }, { ...whole, data: 'ü%' }, { ...whole, kind: 'sheet' },
      await linkTo('pose', '{"half a docu'),
    ];
    for (const link of links) {
      expect(await refusal(link)).toBe(
        'This link cannot be read. Nothing on this device was changed. '
        + 'Perhaps a part of it was cut off: copy the whole link and open it again, or ask the person who sent it for a new one.',
      );
    }
  });
});

describe('a file or a pasted text', () => {
  const chosen = async (kind: SharedLink['kind'], text: string) => {
    const { kv, writes } = recordingKV();
    const page = await openPage(kv);
    return { page, writes, opened: page.openText(kind, text, '"tree.yaml"') };
  };

  it('opens as the document being worked on', async () => {
    const pose = await chosen('pose', storedPose('tree', 'Tree').yaml);
    await pose.opened;
    expect(pose.page.pose.value.name).toBe('Tree');
    const sheet = await chosen('sheet', serializeSheet(storedSheet('monday', 'Monday').spec));
    await sheet.opened;
    expect(sheet.page.sheet.value.name).toBe('Monday');
  });

  it.each([
    ['pose', 'asanakit: 2\nid: tree\n',
      'was made with an earlier version of asanakit and cannot be opened here. Nothing was changed. Make the pose or sheet again here.'],
    ['sheet', 'asanakit: 4\nkind: sheet\n',
      'was made with a newer version of asanakit than the one that is open. Nothing was changed. Close the app, open it again and retry.'],
    ['pose', 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\nfigur: {}\n', 'cannot be read. Nothing was changed. The first problem: figur (line 5): '],
    ['sheet', storedPose('tree', 'Tree').yaml, 'cannot be read. Nothing was changed. The first problem: kind (line 2): this is a pose, and a sheet is needed here'],
  ] as const)('that is no %s of the present format is refused in plain words: %j', async (kind, text, message) => {
    const { page, writes, opened } = await chosen(kind, text);
    await expect(opened).rejects.toThrow(`"tree.yaml" ${message}`);
    page.flush();
    expect(writes).toEqual([]);
    expect([page.pose.value, page.sheet.value]).toEqual([page.blankPose(), page.blankSheet()]);
  });
});
