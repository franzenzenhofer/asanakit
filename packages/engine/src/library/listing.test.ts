import { expect, test } from 'vitest';
import { buildWholeLibrary } from './build-library.js';
import { libraryListing } from './listing.js';

const CHAIR = `asanakit: 3
kind: pose
id: chair
name: Chair Pose
sanskrit: Utkaṭāsana
translation: Fierce Pose
aliases: [Awkward Pose]
family: standing
difficulty: 2
tags: [legs]
shows: left
`;

const FLOW = `asanakit: 3
kind: sheet
id: flow
name: Flow
sections:
  - { name: One, steps: [{ pose: chair, side: both }, { pose: chair }] }
  - { name: Two, steps: [{ pose: chair }] }
poses: [{ id: chair }]
`;

const listing = libraryListing(buildWholeLibrary([
  { path: 'chair.pose.yaml', text: CHAIR },
  { path: 'plain.pose.yaml', text: 'asanakit: 3\nkind: pose\nid: plain\nname: Plain\n' },
  { path: 'flow.sheet.yaml', text: FLOW },
], 'two poses'));

test('a pose is listed with everything somebody may look for it by, and nothing of its body', () => {
  expect(listing.poses[0]).toEqual({
    id: 'chair', name: 'Chair Pose', sanskrit: 'Utkaṭāsana', translation: 'Fierce Pose', aliases: ['Awkward Pose'],
    family: 'standing', difficulty: 2, tags: ['legs'],
  });
});

test('what a pose does not say is not in its entry', () => {
  expect(JSON.parse(JSON.stringify(listing.poses[1]))).toEqual({ id: 'plain', name: 'Plain', aliases: [], tags: [] });
});

test('a sheet is listed with its steps as they are written, over all sections', () => {
  expect(listing.sheets).toEqual([{ id: 'flow', name: 'Flow', steps: 3 }]);
});
