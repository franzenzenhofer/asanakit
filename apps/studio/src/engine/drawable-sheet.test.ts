import { contentHash, parseAuthoredSheet, parsePose } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { olderTadasana, openSite } from '../../tests/site.js';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { drawableSheet } from './drawable-sheet.js';
import { createVersions } from './versions.js';

const [TREE, OLDER] = [poseText('tree', 'Tree', 10), poseText('tree', 'Tree', 5)];
const hashOf = (text: string): Promise<string> => contentHash(parsePose(text));
const pin = await libraryHash('tadasana');
const mixed = parseAuthoredSheet(mixedSheetText({ pin, base: await hashOf(TREE) }));

describe('a sheet for drawing', () => {
  it('has the pinned asana of the library, the whole one and the variation whole', async () => {
    const drawable = await drawableSheet(mixed, [TREE]);
    if ('fault' in drawable) throw new Error(drawable.fault.code);
    const [tadasana, palm, low] = drawable.sheet.poses;
    expect([tadasana, palm]).toMatchObject([{ id: 'tadasana', name: 'Mountain Pose' }, { id: 'palm', name: 'Palm' }]);
    expect(low).toMatchObject({ id: 'tree-low', name: 'Low tree', figure: { joints: { shinL: 10 } } });
    expect(low).not.toHaveProperty('extends');
  });

  it('puts two variations of two versions of one asana together, each with its own', async () => {
    const other = { id: 'tree-old', name: 'Old tree', extends: { id: 'tree', hash: await hashOf(OLDER) as `sha256:${string}` } };
    const drawable = await drawableSheet({ ...mixed, poses: [...mixed.poses ?? [], other] }, [TREE, OLDER]);
    expect(drawable).toMatchObject({ sheet: { poses: [{}, {}, { figure: { joints: { shinL: 10 } } }, { figure: { joints: { shinL: 5 } } }] } });
  });

  it('needs no text for a variation of a bundled asana', async () => {
    const easy = { id: 'easy', name: 'Easy', extends: { id: 'tadasana', hash: pin as `sha256:${string}` } };
    const sheet = parseAuthoredSheet(mixedSheetText({ pin, base: pin }));
    expect(await drawableSheet({ ...sheet, poses: [easy, ...(sheet.poses ?? []).slice(0, 2)], sections: [] }, [])).toMatchObject({ sheet: { poses: [{ id: 'easy', sanskrit: 'Tāḍāsana' }, {}, {}] } });
  });

  it('may have no asana yet', async () => {
    expect(await drawableSheet({ asanakit: 3, kind: 'sheet', id: 'new', name: 'New' }, [])).toMatchObject({ sheet: { sections: [], poses: [] } });
  });

  it('says what is missing: a base, or the drawing that a pin means', async () => {
    expect(await drawableSheet(mixed, [OLDER])).toMatchObject({ fault: { code: 'base-changed', base: 'tree' } });
    const old = parseAuthoredSheet(mixedSheetText({ pin: await hashOf(OLDER), base: await hashOf(TREE) }));
    expect(await drawableSheet(old, [TREE])).toMatchObject({ fault: { code: 'format', problems: [{ code: 'pose-changed', pose: 'tadasana' }] } });
  });

  it('is drawn as it was made when the Library has a newer drawing, also of the base of a variation', async () => {
    const older = await olderTadasana();
    const versions = createVersions((await openSite([older])).load);
    const low = { id: 'low', name: 'Low', extends: { id: 'tadasana', hash: older.hash } };
    const sheet = parseAuthoredSheet(mixedSheetText({ pin: older.hash, base: await hashOf(TREE) }));
    const out = { figure: { aim: { handL: { elevation: 0 } } } };
    expect(await drawableSheet({ ...sheet, poses: [...sheet.poses ?? [], low] }, [TREE], versions)).toMatchObject({ sheet: { poses: [out, {}, {}, out] } });
  });

  it('does not hide a mistake of the program', async () => {
    await expect(drawableSheet({ ...mixed, sections: 7 } as unknown as typeof mixed, [TREE])).rejects.toThrow(TypeError);
  });
});
