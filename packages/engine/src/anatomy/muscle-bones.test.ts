import { expect, test } from 'vitest';
import { bonesShowing } from './muscle-bones.js';
import { MUSCLES } from './muscles.js';

test('where whole bones are coloured, a muscle is shown by one bone of the trunk, or by the same bone of both limbs', () => {
  expect(bonesShowing(MUSCLES.erectorSpinae)).toEqual(['spine']);
  expect(bonesShowing(MUSCLES.quadriceps)).toEqual(['thighL', 'thighR']);
});
