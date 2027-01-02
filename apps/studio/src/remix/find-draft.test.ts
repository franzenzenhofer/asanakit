import { describe, expect, it } from 'vitest';
import type { AsanaDraft } from '../store/draft-record.js';
import { stepDraft } from './find-draft.js';

const draft = (id: string, step: number, sheet = 'flow'): Pick<AsanaDraft, 'id' | 'source'> =>
  ({ id: `${id}@${sheet}.0.${step}`, source: { id, hash: 'sha256:0', at: { sheet, place: { section: 0, step } } } });
const at = (step: number, sheet = 'flow'): { readonly sheet: string; readonly place: { readonly section: number; readonly step: number } } =>
  ({ sheet, place: { section: 0, step } });
/** The asanas of the sheet, in order. */
const shows = (...ids: readonly string[]) => ({ section, step }: { readonly section: number; readonly step: number }): string | undefined =>
  (section === 0 ? ids[step] : undefined);

describe('the draft of a step', () => {
  it('is the one of this place', () => {
    const [first, second] = [draft('tree', 0), draft('tree', 1)];
    expect(stepDraft([first, second], { id: 'tree', at: at(1) }, shows('tree', 'tree'))).toBe(second);
  });

  it('goes along when the step was moved', () => {
    const one = draft('tree', 0);
    expect(stepDraft([one], { id: 'tree', at: at(2) }, shows('boat', 'crow', 'tree'))).toBe(one);
    expect(stepDraft([one], { id: 'tree', at: at(0) }, shows('tree'))).toBe(one);
  });

  it('is not taken from another step that still shows the asana', () => {
    expect(stepDraft([draft('tree', 0)], { id: 'tree', at: at(2) }, shows('tree', 'crow', 'tree'))).toBeUndefined();
  });

  it('is none of another asana, another sheet or a page', () => {
    const page = { id: 'tree', source: { id: 'tree', hash: 'sha256:0' } } as const;
    expect(stepDraft([draft('boat', 0), draft('tree', 5, 'other'), page], { id: 'tree', at: at(0) }, shows('tree'))).toBeUndefined();
  });
});
