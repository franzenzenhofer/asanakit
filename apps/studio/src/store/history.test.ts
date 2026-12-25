import { describe, expect, it } from 'vitest';
import { beginGesture, changed, endGesture, mapHistory, redo, startHistory, undo, type History } from './history.js';

const at = (knee: number): { readonly knee: number } => ({ knee });
type Knee = ReturnType<typeof at>;

/** A pull of a dot: every event gives a new document. */
const pull = (history: History<Knee>, from: number, to: number): History<Knee> => {
  let moving = beginGesture(history);
  for (let knee = from; knee <= to; knee += 1) moving = changed(moving, at(knee));
  return moving;
};

const kneeAfter = (history: History<Knee>): number => history.present.knee;

describe('a gesture', () => {
  it('of 30 events is one step', () => {
    const pulled = endGesture(pull(startHistory(at(0)), 1, 30));
    expect(pulled.past).toEqual([at(0)]);
    expect(kneeAfter(undo(pulled))).toBe(0);
    expect(kneeAfter(redo(undo(pulled)))).toBe(30);
  });

  it('shows every event while it goes on, and remembers where it began', () => {
    const pulled = pull(startHistory(at(0)), 1, 7);
    expect([pulled.present, pulled.gesture, pulled.past]).toEqual([at(7), at(0), []]);
  });

  it('that comes back to where it began is no step, and what was undone can still be done again', () => {
    const start = at(0);
    const undone = undo(changed(startHistory(start), at(50)));
    const back = endGesture(changed(changed(beginGesture(undone), at(3)), at(0)));
    expect(back).toEqual(undone);
    expect(back.present).toBe(start);
  });

  it('that never ended is ended by the next one and by an undo', () => {
    const second = endGesture(pull(pull(startHistory(at(0)), 1, 5), 6, 9));
    expect(second.past).toEqual([at(0), at(5)]);
    expect(kneeAfter(undo(pull(startHistory(at(0)), 1, 5)))).toBe(0);
    expect(endGesture(second)).toBe(second);
  });
});

describe('steps', () => {
  it('are undone and done again in their order', () => {
    const three = [at(1), at(2), at(3)].reduce<History<Knee>>(changed, startHistory(at(0)));
    const back = undo(undo(three));
    expect([kneeAfter(back), kneeAfter(undo(back)), kneeAfter(redo(back)), kneeAfter(redo(redo(back)))]).toEqual([1, 0, 2, 3]);
  });

  it('end at both ends', () => {
    const start = startHistory(at(0));
    expect([undo(start), redo(start)]).toEqual([start, start]);
  });

  it('that were undone are gone after another change', () => {
    const other = changed(undo(changed(startHistory(at(0)), at(1))), at(9));
    expect(redo(other)).toEqual(other);
    expect(kneeAfter(undo(other))).toBe(0);
  });

  it('that change nothing are none', () => {
    const start = startHistory(at(0));
    expect(changed(start, at(0))).toBe(start);
  });
});

it('a document that becomes another one does so in every step, also in the middle of a gesture', () => {
  const pulled = pull(undo(changed(changed(startHistory(at(0)), at(1)), at(2))), 3, 4);
  expect(mapHistory(pulled, ({ knee }) => at(knee + 100))).toEqual({ past: [at(100)], gesture: at(101), present: at(104), future: [at(102)] });
  expect(mapHistory(startHistory(at(0)), ({ knee }) => at(knee + 100))).toEqual(startHistory(at(100)));
});
