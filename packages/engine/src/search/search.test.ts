import { describe, expect, it } from 'vitest';
import type { SearchablePose } from './fields.js';
import { searchPoses } from './search.js';

const pose = (name: string, more: Partial<SearchablePose> = {}): SearchablePose =>
  ({ id: name.toLowerCase().replaceAll(' ', '-'), name, aliases: [], tags: [], ...more });

const namesFor = (query: string, poses: readonly SearchablePose[]): readonly string[] =>
  searchPoses(query, poses).map(({ name }) => name);

describe('the order of what is found', () => {
  it('goes from the whole name to its start, a later word, the inside, words apart, and other fields', () => {
    const poses = [
      pose('Sleeping', { tags: ['side bend'] }),
      pose('Side of a Bend'),
      pose('Topside Bender'),
      pose('Long Side Bend'),
      pose('Side Bend Twist'),
      pose('Side Bend'),
    ];
    expect(namesFor('side bend', poses)).toEqual([...poses].reverse().map(({ name }) => name));
  });

  it('puts the spelling that was typed before another spelling of the same sound', () => {
    expect(namesFor('veera', [pose('Vira'), pose('Veera')])).toEqual(['Veera', 'Vira']);
  });

  it('does not take tree for the beginning of every word with tr', () => {
    expect(namesFor('tree', [pose('Tree Pose'), pose('Trikonasana'), pose('Ustrasana')])).toEqual(['Tree Pose']);
  });

  it('puts the name of which least is missing first among equals, whatever the order they came in', () => {
    const triangles = [pose('Revolved Side Triangle'), pose('Extended Triangle')];
    const names = ['Extended Triangle', 'Revolved Side Triangle'];
    expect(namesFor('triangle', triangles)).toEqual(names);
    expect(namesFor('triangle', triangles.toReversed())).toEqual(names);
  });

  it('takes a numeral at the end for a whole word: I is not the beginning of II', () => {
    const sages = [pose('Pose Dedicated to the Sage II'), pose('Pose Dedicated to the Sage I')];
    expect(namesFor('sage I', sages)).toEqual(['Pose Dedicated to the Sage I', 'Pose Dedicated to the Sage II']);
    expect(namesFor('sage II', sages.toReversed())).toEqual(['Pose Dedicated to the Sage II']);
  });

  it('leaves equal finds in the order they came in', () => {
    expect(namesFor('warrior', [pose('Warrior III'), pose('Warrior I')])).toEqual(['Warrior III', 'Warrior I']);
  });
});

describe('what a pose is found by', () => {
  const chair = pose('Chair', { id: 'my-chair', sanskrit: 'Utkaṭāsana', translation: 'Fierce', aliases: ['Awkward'], family: 'standing', tags: ['squat'] });

  it.each(['chair', 'my-chair', 'utkatasana', 'fierce', 'awkward', 'standing', 'squat'])('%s', (query) => {
    expect(searchPoses(query, [pose('Tree'), chair])).toEqual([chair]);
  });

  it('needs all words in one name', () => {
    expect(searchPoses('chair awkward', [chair])).toEqual([]);
  });
});

it('nothing typed, or no letter, finds every pose', () => {
  const poses = [pose('Tree'), pose('Chair')];
  expect(searchPoses('', poses)).toEqual(poses);
  expect(searchPoses(' - ', poses)).toEqual(poses);
});

describe('a typing slip', () => {
  const poses = [pose('Halasana'), pose('Extended Triangle'), pose('Crow')];

  it.each([
    ['a letter missing', 'halsana', 'Halasana'],
    ['a letter wrong', 'halagana', 'Halasana'],
    ['two letters swapped', 'traingle', 'Extended Triangle'],
    ['one slip in one of two words', 'extended triengle', 'Extended Triangle'],
  ])('%s: %s', (_slip, query, name) => {
    expect(namesFor(query, poses)).toEqual([name]);
  });

  it('leaves the best find first: the whole name before one of its words', () => {
    const some = [pose('Handstand', { sanskrit: 'Adho Mukha Vṛkṣāsana' }), pose('Tree Pose', { sanskrit: 'Vṛkṣāsana' })];
    expect(namesFor('vrakshasana', some)).toEqual(['Tree Pose', 'Handstand']);
  });

  it('counts only when nothing else is found', () => {
    expect(namesFor('halasana', [...poses, pose('Malasana')])).toEqual(['Halasana']);
  });

  it('is not guessed in a short word, nor twice in one word', () => {
    expect(namesFor('crew', poses)).toEqual([]);
    expect(namesFor('hulusana', poses)).toEqual([]);
  });
});

it('a name of any length is found by its beginning, and does not hold up the search', () => {
  const long = pose('Tree Pose', { sanskrit: `Garland ${'1a'.repeat(50_000)}` });
  const began = performance.now();
  expect(namesFor('garland', [long])).toEqual(['Tree Pose']);
  // Without the limit it takes more than half a minute, so a busy machine does not matter.
  expect(performance.now() - began).toBeLessThan(5000);
});
